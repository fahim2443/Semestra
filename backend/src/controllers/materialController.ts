import { Request, Response } from 'express';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { activityService } from '../services/activityService';
import { scoringService } from '../services/scoringService';
import { notificationService } from '../services/notificationService';
import { uploadToStorage } from '../services/storageService';

// Helper to safely extract string params
const getStringParam = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0];
  return value || '';
};

type MaterialType =
  | 'LECTURE_NOTE'
  | 'SLIDE'
  | 'ASSIGNMENT'
  | 'LAB_REPORT'
  | 'QUESTION_PAPER'
  | 'SOLUTION'
  | 'REFERENCE'
  | 'SYLLABUS'
  | 'OTHER';

type ExamType = 'MIDTERM' | 'FINAL' | 'RETAKE' | 'QUIZ' | 'CLASS_TEST';

type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';

export const materialController = {
  // ─── Upload Material ─────────────────────────────────────────────

  async upload(req: Request, res: Response): Promise<void> {
    const file = req.file;
    if (!file) {
      throw new AppError('File is required', 400);
    }

    const {
      title,
      description,
      subjectId,
      materialType,
      examYear,
      examType,
      difficultyLevel,
      isImportant,
      chapters,
      topicIds,
    } = req.body;

    if (!title || !subjectId || !materialType) {
      throw new AppError('title, subjectId, and materialType are required', 400);
    }

    // Validate subject exists and get university/major context
    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
      include: {
        semester: {
          include: {
            major: { select: { id: true, universityId: true } },
          },
        },
      },
    });

    if (!subject) {
      throw new AppError('Subject not found', 404);
    }

    const universityId = subject.semester.major.universityId;
    const subjectMajorId = subject.semester.major.id;

    // Verify user belongs to this university
    if (req.user!.universityId !== universityId && req.user!.role !== 'ADMIN') {
      throw new AppError('You can only upload to your own university', 403);
    }

    // Verify user has selected a major and it matches the subject's major (skip for ADMIN)
    if (req.user!.role !== 'ADMIN') {
      if (!req.user!.majorId) {
        throw new AppError('You must select a major before uploading materials. Go to your university page to choose your major.', 403);
      }
      if (req.user!.majorId !== subjectMajorId) {
        throw new AppError('You can only upload materials to subjects in your own major. You can view and download materials from any major.', 403);
      }
    }

    // ── Storage limit check ──────────────────────────────────────
    const university = await prisma.university.findUnique({
      where: { id: universityId },
      select: { storageLimitBytes: true },
    });

    if (university) {
      const usageResult = await prisma.$queryRaw<[{ total: bigint | null }]>`
        SELECT COALESCE(SUM(m."fileSize"), 0) AS total
        FROM "Material" m
        JOIN "Subject" s ON m."subjectId" = s."id"
        JOIN "Semester" sem ON s."semesterId" = sem."id"
        JOIN "Major" maj ON sem."majorId" = maj."id"
        WHERE maj."universityId" = ${universityId}
          AND m."isDeleted" = false
      `;
      const currentUsage = Number(usageResult[0]?.total ?? 0);
      const limit = Number(university.storageLimitBytes);

      if (currentUsage + file.size > limit) {
        const usedMB = (currentUsage / (1024 * 1024)).toFixed(1);
        const limitMB = (limit / (1024 * 1024)).toFixed(0);
        throw new AppError(
          `Storage limit exceeded. Your university has used ${usedMB} MB of ${limitMB} MB. This file (${(file.size / (1024 * 1024)).toFixed(1)} MB) would exceed the limit.`,
          413
        );
      }
    }

    let parsedChapters: string[] = [];
    if (chapters) {
      try {
        parsedChapters = typeof chapters === 'string' ? JSON.parse(chapters) : chapters;
        if (!Array.isArray(parsedChapters)) parsedChapters = [];
      } catch {
        parsedChapters = [];
      }
    }
    let parsedTopicIds: string[] = [];
    if (topicIds) {
      try {
        parsedTopicIds = typeof topicIds === 'string' ? JSON.parse(topicIds) : topicIds;
        if (!Array.isArray(parsedTopicIds)) parsedTopicIds = [];
      } catch {
        parsedTopicIds = [];
      }
    }

    // Upload file to R2 Storage
    const { publicUrl } = await uploadToStorage(file);

    // Fix multer filename encoding (latin1 → utf8)
    const originalFileName = Buffer.from(file.originalname, 'latin1').toString('utf8');

    const material = await prisma.material.create({
      data: {
        title,
        description: description || null,
        fileUrl: publicUrl,
        fileSize: file.size,
        fileType: file.mimetype,
        originalFileName,
        subjectId,
        uploaderId: req.user!.userId,
        materialType: materialType as MaterialType,
        examYear: examYear ? (() => {
          const year = parseInt(examYear);
          return (year >= 1900 && year <= 2100) ? year : null;
        })() : null,
        examType: examType ? (examType as ExamType) : null,
        difficultyLevel: difficultyLevel ? (difficultyLevel as DifficultyLevel) : null,
        isImportant: isImportant === 'true' || isImportant === true,
        chapters: parsedChapters,
        versions: {
          create: {
            versionNumber: 1,
            fileUrl: publicUrl,
            fileSize: file.size,
            fileType: file.mimetype,
            originalFileName,
            uploadedById: req.user!.userId,
            changeNote: 'Initial upload',
          },
        },
        topics: parsedTopicIds.length > 0
          ? { create: parsedTopicIds.map((topicId: string) => ({ topicId })) }
          : undefined,
      },
      include: {
        uploader: { select: { id: true, email: true, displayName: true, contributionScore: true } },
        versions: true,
        topics: { include: { topic: true } },
      },
    });

    // Log activity
    await activityService.log({
      action: 'UPLOAD',
      userId: req.user!.userId,
      universityId,
      materialId: material.id,
      metadata: { title, materialType },
    });

    // Recalculate contribution score
    await scoringService.recalculateScore(req.user!.userId);

    res.status(201).json(material);
  },

  // ─── Batch Upload Materials ──────────────────────────────────────

  async batchUpload(req: Request, res: Response): Promise<void> {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      throw new AppError('At least one file is required', 400);
    }

    const { subjectId, materialType } = req.body;

    if (!subjectId || !materialType) {
      throw new AppError('subjectId and materialType are required', 400);
    }

    // Validate subject & get university context
    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
      include: {
        semester: {
          include: {
            major: { select: { id: true, universityId: true } },
          },
        },
      },
    });

    if (!subject) {
      throw new AppError('Subject not found', 404);
    }

    const universityId = subject.semester.major.universityId;
    const subjectMajorId = subject.semester.major.id;

    // Verify user belongs to this university
    if (req.user!.universityId !== universityId && req.user!.role !== 'ADMIN') {
      throw new AppError('You can only upload to your own university', 403);
    }

    // Verify user has selected a major and it matches the subject's major (skip for ADMIN)
    if (req.user!.role !== 'ADMIN') {
      if (!req.user!.majorId) {
        throw new AppError('You must select a major before uploading materials. Go to your university page to choose your major.', 403);
      }
      if (req.user!.majorId !== subjectMajorId) {
        throw new AppError('You can only upload materials to subjects in your own major. You can view and download materials from any major.', 403);
      }
    }

    // Storage limit check for total batch size
    const totalBatchSize = files.reduce((sum, f) => sum + f.size, 0);
    const university = await prisma.university.findUnique({
      where: { id: universityId },
      select: { storageLimitBytes: true },
    });

    if (university) {
      const usageResult = await prisma.$queryRaw<[{ total: bigint | null }]>`
        SELECT COALESCE(SUM(m."fileSize"), 0) AS total
        FROM "Material" m
        JOIN "Subject" s ON m."subjectId" = s."id"
        JOIN "Semester" sem ON s."semesterId" = sem."id"
        JOIN "Major" maj ON sem."majorId" = maj."id"
        WHERE maj."universityId" = ${universityId}
          AND m."isDeleted" = false
      `;
      const currentUsage = Number(usageResult[0]?.total ?? 0);
      const limit = Number(university.storageLimitBytes);

      if (currentUsage + totalBatchSize > limit) {
        const usedMB = (currentUsage / (1024 * 1024)).toFixed(1);
        const limitMB = (limit / (1024 * 1024)).toFixed(0);
        const batchMB = (totalBatchSize / (1024 * 1024)).toFixed(1);
        throw new AppError(
          `Storage limit exceeded. Your university has used ${usedMB} MB of ${limitMB} MB. These files (${batchMB} MB total) would exceed the limit.`,
          413
        );
      }
    }

    // Parse optional shared metadata
    const parsedChapters = req.body.chapters
      ? (typeof req.body.chapters === 'string' ? JSON.parse(req.body.chapters) : req.body.chapters)
      : [];
    const parsedTopicIds = req.body.topicIds
      ? (typeof req.body.topicIds === 'string' ? JSON.parse(req.body.topicIds) : req.body.topicIds)
      : [];

    // Parse per-file titles (JSON array matching file order)
    // Falls back to filename without extension
    let titles: string[] = [];
    try {
      titles = req.body.titles ? JSON.parse(req.body.titles) : [];
    } catch { titles = []; }

    const results: any[] = [];
    const errors: { filename: string; error: string }[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const { publicUrl } = await uploadToStorage(file);
        const originalFileName = Buffer.from(file.originalname, 'latin1').toString('utf8');
        const title = titles[i] || originalFileName.replace(/\.[^.]+$/, '');

        const material = await prisma.material.create({
          data: {
            title,
            description: req.body.description || null,
            fileUrl: publicUrl,
            fileSize: file.size,
            fileType: file.mimetype,
            originalFileName,
            subjectId,
            uploaderId: req.user!.userId,
            materialType: materialType as MaterialType,
            examYear: req.body.examYear ? parseInt(req.body.examYear) : null,
            examType: req.body.examType ? (req.body.examType as ExamType) : null,
            difficultyLevel: req.body.difficultyLevel ? (req.body.difficultyLevel as DifficultyLevel) : null,
            isImportant: req.body.isImportant === 'true' || req.body.isImportant === true,
            chapters: parsedChapters,
            versions: {
              create: {
                versionNumber: 1,
                fileUrl: publicUrl,
                fileSize: file.size,
                fileType: file.mimetype,
                originalFileName,
                uploadedById: req.user!.userId,
                changeNote: 'Initial upload',
              },
            },
            topics: parsedTopicIds.length > 0
              ? { create: parsedTopicIds.map((topicId: string) => ({ topicId })) }
              : undefined,
          },
        });

        await activityService.log({
          action: 'UPLOAD',
          userId: req.user!.userId,
          universityId,
          materialId: material.id,
          metadata: { title, materialType },
        });

        results.push({ id: material.id, title, filename: originalFileName });
      } catch (err: any) {
        errors.push({ filename: file.originalname, error: err.message });
      }
    }

    // Recalculate once for the batch
    await scoringService.recalculateScore(req.user!.userId);

    res.status(201).json({
      uploaded: results.length,
      failed: errors.length,
      results,
      errors,
    });
  },

  // ─── Update Material (creates new version) ──────────────────────

  async update(req: Request, res: Response): Promise<void> {
    const materialId = getStringParam(req.params.materialId);
    const file = req.file;

    const existing = await prisma.material.findUnique({
      where: { id: materialId },
      include: {
        subject: {
          include: {
            semester: { include: { major: { select: { universityId: true } } } },
          },
        },
      },
    });

    if (!existing || existing.isDeleted) {
      throw new AppError('Material not found', 404);
    }

    // Only uploader, CLASS_REP, or ADMIN can update
    if (
      existing.uploaderId !== req.user!.userId &&
      !['CLASS_REP', 'ADMIN'].includes(req.user!.role)
    ) {
      throw new AppError('You can only update your own materials', 403);
    }

    const {
      title,
      description,
      materialType,
      examYear,
      examType,
      difficultyLevel,
      isImportant,
      chapters,
      topicIds,
      changeNote,
    } = req.body;

    const updateData: any = {};
    if (title) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (materialType) updateData.materialType = materialType;
    if (examYear !== undefined) updateData.examYear = examYear ? parseInt(examYear) : null;
    if (examType !== undefined) updateData.examType = examType || null;
    if (difficultyLevel !== undefined) updateData.difficultyLevel = difficultyLevel || null;
    if (isImportant !== undefined) updateData.isImportant = isImportant === 'true' || isImportant === true;
    if (chapters) updateData.chapters = typeof chapters === 'string' ? JSON.parse(chapters) : chapters;

    // If new file uploaded, create new version
    if (file) {
      // ── Storage limit check ──────────────────────────────────────
      const universityId = existing.subject.semester.major.universityId;
      const university = await prisma.university.findUnique({
        where: { id: universityId },
        select: { storageLimitBytes: true },
      });

      if (university) {
        const usageResult = await prisma.$queryRaw<[{ total: bigint | null }]>`
          SELECT COALESCE(SUM(m."fileSize"), 0) AS total
          FROM "Material" m
          JOIN "Subject" s ON m."subjectId" = s."id"
          JOIN "Semester" sem ON s."semesterId" = sem."id"
          JOIN "Major" maj ON sem."majorId" = maj."id"
          WHERE maj."universityId" = ${universityId}
            AND m."isDeleted" = false
        `;
        const currentUsage = Number(usageResult[0]?.total ?? 0);
        const limit = Number(university.storageLimitBytes);
        // Net change: new file size minus the old file size being replaced
        const netIncrease = file.size - (existing.fileSize || 0);

        if (netIncrease > 0 && currentUsage + netIncrease > limit) {
          const usedMB = (currentUsage / (1024 * 1024)).toFixed(1);
          const limitMB = (limit / (1024 * 1024)).toFixed(0);
          throw new AppError(
            `Storage limit exceeded. Your university has used ${usedMB} MB of ${limitMB} MB. This file (${(file.size / (1024 * 1024)).toFixed(1)} MB) would exceed the limit.`,
            413
          );
        }
      }

      const newVersionNumber = existing.currentVersion + 1;

      // Upload new file to R2 Storage
      const { publicUrl } = await uploadToStorage(file);
      const updatedFileName = Buffer.from(file.originalname, 'latin1').toString('utf8');

      await prisma.materialVersion.create({
        data: {
          materialId,
          versionNumber: newVersionNumber,
          fileUrl: publicUrl,
          fileSize: file.size,
          fileType: file.mimetype,
          originalFileName: updatedFileName,
          uploadedById: req.user!.userId,
          changeNote: changeNote || `Version ${newVersionNumber}`,
        },
      });

      updateData.currentVersion = newVersionNumber;
      updateData.fileUrl = publicUrl;
      updateData.fileSize = file.size;
      updateData.fileType = file.mimetype;
      updateData.originalFileName = updatedFileName;

      await activityService.log({
        action: 'VERSION_CREATE',
        userId: req.user!.userId,
        universityId: existing.subject.semester.major.universityId,
        materialId,
        metadata: { versionNumber: newVersionNumber, changeNote },
      });
    }

    // Update topic associations
    if (topicIds) {
      const parsed = typeof topicIds === 'string' ? JSON.parse(topicIds) : topicIds;
      await prisma.materialTopic.deleteMany({ where: { materialId } });
      if (parsed.length > 0) {
        await prisma.materialTopic.createMany({
          data: parsed.map((topicId: string) => ({ materialId, topicId })),
        });
      }
    }

    const material = await prisma.material.update({
      where: { id: materialId },
      data: updateData,
      include: {
        uploader: { select: { id: true, email: true, displayName: true, contributionScore: true } },
        versions: { orderBy: { versionNumber: 'desc' } },
        topics: { include: { topic: true } },
      },
    });

    await activityService.log({
      action: 'UPDATE',
      userId: req.user!.userId,
      universityId: existing.subject.semester.major.universityId,
      materialId,
      metadata: { changes: Object.keys(updateData) },
    });

    await scoringService.recalculateScore(existing.uploaderId);

    res.json(material);
  },

  // ─── Soft Delete ─────────────────────────────────────────────────

  async softDelete(req: Request, res: Response): Promise<void> {
    const materialId = getStringParam(req.params.materialId);

    const existing = await prisma.material.findUnique({
      where: { id: materialId },
      include: {
        subject: {
          include: {
            semester: { include: { major: { select: { id: true, universityId: true } } } },
          },
        },
      },
    });

    if (!existing) {
      throw new AppError('Material not found', 404);
    }

    // Only CLASS_REP or ADMIN can soft delete
    if (
      !['CLASS_REP', 'ADMIN'].includes(req.user!.role)
    ) {
      throw new AppError('Only Class Representatives or Admins can delete materials', 403);
    }

    // CLASS_REP can only delete materials in their own major
    if (
      req.user!.role === 'CLASS_REP' &&
      req.user!.majorId &&
      req.user!.majorId !== existing.subject.semester.major.id
    ) {
      throw new AppError('Class Representatives can only manage materials in their own major', 403);
    }

    await prisma.material.update({
      where: { id: materialId },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedById: req.user!.userId,
      },
    });

    await activityService.log({
      action: 'SOFT_DELETE',
      userId: req.user!.userId,
      universityId: existing.subject.semester.major.universityId,
      materialId,
    });

    await scoringService.recalculateScore(existing.uploaderId);

    res.json({ message: 'Material soft-deleted' });
  },

  // ─── Restore ─────────────────────────────────────────────────────

  async restore(req: Request, res: Response): Promise<void> {
    const materialId = getStringParam(req.params.materialId);

    const existing = await prisma.material.findUnique({
      where: { id: materialId },
      include: {
        subject: {
          include: {
            semester: { include: { major: { select: { universityId: true } } } },
          },
        },
      },
    });

    if (!existing) {
      throw new AppError('Material not found', 404);
    }

    if (
      !['CLASS_REP', 'ADMIN'].includes(req.user!.role)
    ) {
      throw new AppError('Only Class Representatives or Admins can restore materials', 403);
    }

    await prisma.material.update({
      where: { id: materialId },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedById: null,
      },
    });

    await activityService.log({
      action: 'RESTORE',
      userId: req.user!.userId,
      universityId: existing.subject.semester.major.universityId,
      materialId,
    });

    await scoringService.recalculateScore(existing.uploaderId);

    res.json({ message: 'Material restored' });
  },

  // ─── Permanent Delete (admin only) ──────────────────────────────

  async permanentDelete(req: Request, res: Response): Promise<void> {
    const materialId = getStringParam(req.params.materialId);

    const existing = await prisma.material.findUnique({
      where: { id: materialId },
      include: {
        subject: {
          include: {
            semester: { include: { major: { select: { universityId: true } } } },
          },
        },
      },
    });

    if (!existing) {
      throw new AppError('Material not found', 404);
    }

    // Only ADMIN can permanently delete
    if (req.user!.role !== 'ADMIN') {
      throw new AppError('Only Admins can permanently delete materials', 403);
    }

    await activityService.log({
      action: 'PERMANENT_DELETE',
      userId: req.user!.userId,
      universityId: existing.subject.semester.major.universityId,
      materialId,
      metadata: { title: existing.title, fileUrl: existing.fileUrl },
    });

    await prisma.material.delete({ where: { id: materialId } });
    await scoringService.recalculateScore(existing.uploaderId);

    res.json({ message: 'Material permanently deleted' });
  },

  // ─── Get Material By ID ─────────────────────────────────────────

  async getById(req: Request, res: Response): Promise<void> {
    const materialId = getStringParam(req.params.materialId);

    const material = await prisma.material.findUnique({
      where: { id: materialId },
      include: {
        uploader: {
          select: {
            id: true,
            email: true,
            displayName: true,
            contributionScore: true,
            avatarUrl: true,
          },
        },
        versions: { orderBy: { versionNumber: 'desc' } },
        topics: { include: { topic: true } },
        subject: {
          include: {
            semester: {
              include: {
                major: {
                  include: {
                    university: { select: { id: true, name: true, slug: true } },
                  },
                },
              },
            },
          },
        },
        _count: { select: { upvotes: true, downloads: true } },
      },
    });

    if (!material || material.isDeleted) {
      throw new AppError('Material not found', 404);
    }

    // Check if current user has upvoted
    let hasUpvoted = false;
    if (req.user) {
      const upvote = await prisma.upvote.findUnique({
        where: {
          userId_materialId: {
            userId: req.user.userId,
            materialId,
          },
        },
      });
      hasUpvoted = !!upvote;
    }

    res.json({ ...material, hasUpvoted });
  },

  // ─── List Materials for Subject ──────────────────────────────────

  async listBySubject(req: Request, res: Response): Promise<void> {
    const subjectId = getStringParam(req.params.subjectId);
    const {
      page = '1',
      limit = '20',
      sortBy = 'createdAt',
      sortOrder = 'desc',
      materialType,
      examType,
      examYear,
      difficultyLevel,
      isImportant,
      topicId,
      search,
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {
      subjectId,
      isDeleted: false,
    };

    if (materialType) where.materialType = materialType as MaterialType;
    if (examType) where.examType = examType as ExamType;
    if (examYear) where.examYear = parseInt(examYear as string);
    if (difficultyLevel) where.difficultyLevel = difficultyLevel as DifficultyLevel;
    if (isImportant === 'true') where.isImportant = true;
    if (topicId) {
      where.topics = { some: { topicId: topicId as string } };
    }
    if (search) {
      where.OR = [
        { title: { contains: search as string, mode: 'insensitive' } },
        { description: { contains: search as string, mode: 'insensitive' } },
        { chapters: { has: search as string } },
      ];
    }

    // Sorting
    let orderBy: any = {};
    switch (sortBy) {
      case 'downloads':
        orderBy = { downloadCount: sortOrder as 'asc' | 'desc' };
        break;
      case 'upvotes':
        orderBy = { upvoteCount: sortOrder as 'asc' | 'desc' };
        break;
      case 'examRelevance':
        orderBy = { examYear: 'desc' };
        break;
      default:
        orderBy = { createdAt: sortOrder as 'asc' | 'desc' };
    }

    const [materials, total] = await Promise.all([
      prisma.material.findMany({
        where,
        orderBy,
        skip,
        take: limitNum,
        include: {
          uploader: {
            select: {
              id: true,
              email: true,
              displayName: true,
              contributionScore: true,
            },
          },
          topics: { include: { topic: true } },
          _count: { select: { upvotes: true, downloads: true } },
        },
      }),
      prisma.material.count({ where }),
    ]);

    res.json({
      materials,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  },

  // ─── Question Papers (last 5 years) ─────────────────────────────

  async getQuestionPapers(req: Request, res: Response): Promise<void> {
    const subjectId = getStringParam(req.params.subjectId);
    const currentYear = new Date().getFullYear();

    const papers = await prisma.material.findMany({
      where: {
        subjectId,
        materialType: 'QUESTION_PAPER',
        isDeleted: false,
        examYear: { gte: currentYear - 5 },
      },
      orderBy: [{ examYear: 'desc' }, { examType: 'asc' }],
      include: {
        uploader: {
          select: { id: true, email: true, displayName: true, contributionScore: true },
        },
        _count: { select: { upvotes: true, downloads: true } },
      },
    });

    // Group by year
    const grouped: Record<number, typeof papers> = {};
    for (const paper of papers) {
      const year = paper.examYear!;
      if (!grouped[year]) grouped[year] = [];
      grouped[year].push(paper);
    }

    res.json({ papers, grouped });
  },

  // ─── Upvote / Remove Upvote ──────────────────────────────────────

  async toggleUpvote(req: Request, res: Response): Promise<void> {
    const materialId = getStringParam(req.params.materialId);

    const material = await prisma.material.findUnique({
      where: { id: materialId },
      include: {
        subject: {
          include: {
            semester: {
              include: {
                major: {
                  include: { university: { select: { id: true, slug: true } } },
                },
              },
            },
          },
        },
      },
    }) as any;

    if (!material || material.isDeleted) {
      throw new AppError('Material not found', 404);
    }

    const existing = await prisma.upvote.findUnique({
      where: {
        userId_materialId: {
          userId: req.user!.userId,
          materialId,
        },
      },
    });

    if (existing) {
      // Remove upvote
      await prisma.upvote.delete({ where: { id: existing.id } });
      await prisma.material.update({
        where: { id: materialId },
        data: { upvoteCount: { decrement: 1 } },
      });

      await activityService.log({
        action: 'REMOVE_UPVOTE',
        userId: req.user!.userId,
        universityId: material.subject.semester.major.university.id,
        materialId,
      });

      await scoringService.recalculateScore(material.uploaderId);

      res.json({ upvoted: false });
    } else {
      // Add upvote
      await prisma.upvote.create({
        data: {
          userId: req.user!.userId,
          materialId,
        },
      });
      await prisma.material.update({
        where: { id: materialId },
        data: { upvoteCount: { increment: 1 } },
      });

      await activityService.log({
        action: 'UPVOTE',
        userId: req.user!.userId,
        universityId: material.subject.semester.major.university.id,
        materialId,
      });

      await scoringService.recalculateScore(material.uploaderId);

      // Notify the uploader
      const univ = material.subject.semester.major.university;
      const matLink = `/university/${univ.slug}/${material.subject.semester.major.id}/${material.subject.semester.id}/${material.subject.id}/material/${material.id}`;
      await notificationService.create({
        userId: material.uploaderId,
        type: 'UPVOTE',
        title: 'Your file was upvoted',
        body: `Someone upvoted "${material.title}"`,
        link: matLink,
        actorId: req.user!.userId,
        materialId,
      });

      res.json({ upvoted: true });
    }
  },

  // ─── Download (track & serve) ────────────────────────────────────

  async download(req: Request, res: Response): Promise<void> {
    const materialId = getStringParam(req.params.materialId);

    const material = await prisma.material.findUnique({
      where: { id: materialId },
      include: {
        subject: {
          include: {
            semester: { include: { major: { select: { universityId: true } } } },
          },
        },
      },
    });

    if (!material || material.isDeleted) {
      throw new AppError('Material not found', 404);
    }

    // Track download
    await prisma.download.create({
      data: {
        userId: req.user?.userId || null,
        materialId,
      },
    });

    await prisma.material.update({
      where: { id: materialId },
      data: { downloadCount: { increment: 1 } },
    });

    // Only log activity if user is authenticated (anonymous downloads skip activity log to avoid FK violation)
    if (req.user?.userId) {
      await activityService.log({
        action: 'DOWNLOAD',
        userId: req.user.userId,
        universityId: material.subject.semester.major.universityId,
        materialId,
      });
    }

    if (material.uploaderId) {
      await scoringService.recalculateScore(material.uploaderId);
    }

    // Return file URL for client-side download
    // Append download params so the proxy forces Content-Disposition: attachment
    let downloadUrl = material.fileUrl;
    if (downloadUrl.startsWith('/api/files/')) {
      const sep = downloadUrl.includes('?') ? '&' : '?';
      downloadUrl = `${downloadUrl}${sep}download=true&filename=${encodeURIComponent(material.originalFileName || 'download')}`;
    }

    res.json({
      fileUrl: downloadUrl,
      fileName: material.originalFileName,
      downloadCount: material.downloadCount + 1,
    });
  },

  // ─── Version History ──────────────────────────────────────────────

  async getVersionHistory(req: Request, res: Response): Promise<void> {
    const materialId = getStringParam(req.params.materialId);

    // Check material exists first to return proper 404
    const material = await prisma.material.findUnique({
      where: { id: materialId },
      select: { id: true, isDeleted: true },
    });

    if (!material) {
      throw new AppError('Material not found', 404);
    }

    if (material.isDeleted) {
      throw new AppError('Material has been deleted', 410);
    }

    const versions = await prisma.materialVersion.findMany({
      where: { materialId },
      orderBy: { versionNumber: 'desc' },
    });

    res.json(versions);
  },

  // ─── Activity Logs ───────────────────────────────────────────────

  async getMaterialLogs(req: Request, res: Response): Promise<void> {
    const materialId = getStringParam(req.params.materialId);
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;

    // Check material exists first to return proper 404
    const material = await prisma.material.findUnique({
      where: { id: materialId },
      select: { id: true, isDeleted: true },
    });

    if (!material) {
      throw new AppError('Material not found', 404);
    }

    if (material.isDeleted) {
      throw new AppError('Material has been deleted', 410);
    }

    const result = await activityService.getMaterialLogs(materialId, page, limit);
    res.json(result);
  },
};
