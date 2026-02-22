import { Request, Response } from 'express';
import prisma from '../config/database';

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

export const searchController = {
  async search(req: Request, res: Response): Promise<void> {
    const {
      q,
      uploaderId,
      universityId,
      majorId,
      semesterId,
      subjectId,
      materialType,
      examType,
      examYear,
      tags,
      difficultyLevel,
      isImportant,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = '1',
      limit = '20',
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {
      isDeleted: false,
    };

    // Uploader filter
    if (uploaderId) {
      where.uploaderId = uploaderId as string;
    }

    // Keyword search
    if (q) {
      where.OR = [
        { title: { contains: q as string, mode: 'insensitive' } },
        { description: { contains: q as string, mode: 'insensitive' } },
        { originalFileName: { contains: q as string, mode: 'insensitive' } },
        { chapters: { has: q as string } },
      ];
    }

    // Hierarchy filters
    if (subjectId) {
      where.subjectId = subjectId as string;
    } else if (semesterId) {
      where.subject = { semesterId: semesterId as string };
    } else if (majorId) {
      where.subject = { semester: { majorId: majorId as string } };
    } else if (universityId) {
      where.subject = { semester: { major: { universityId: universityId as string } } };
    }

    // Type filters
    if (materialType) where.materialType = materialType as MaterialType;
    if (examType) where.examType = examType as any;
    if (examYear) where.examYear = parseInt(examYear as string);
    if (difficultyLevel) where.difficultyLevel = difficultyLevel as any;
    if (isImportant === 'true') where.isImportant = true;

    // Tag filter
    if (tags) {
      const tagList = (tags as string).split(',').map(t => t.trim());
      where.chapters = { hasSome: tagList };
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
          subject: {
            select: {
              id: true,
              name: true,
              code: true,
              semester: {
                select: {
                  id: true,
                  name: true,
                  major: {
                    select: {
                      id: true,
                      name: true,
                      code: true,
                      university: {
                        select: { id: true, name: true, slug: true },
                      },
                    },
                  },
                },
              },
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
};
