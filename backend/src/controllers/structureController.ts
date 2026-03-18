import { Request, Response } from 'express';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { activityService } from '../services/activityService';
import { isTransientDbError, withDbRetry } from '../utils/dbRetry';

const ROLES_THAT_CAN_DELETE = ['CLASS_REP', 'UNI_ADMIN', 'ADMIN'];

const getStringParam = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0];
  return value || '';
};

export const structureController = {
  // ─── Majors ──────────────────────────────────────────────────────

  async createMajor(req: Request, res: Response): Promise<void> {
    const { universityId, name, code } = req.body;

    if (!universityId || !name || !code) {
      throw new AppError('universityId, name, and code are required', 400);
    }

    const major = await prisma.major.create({
      data: { name, code: code.toUpperCase(), universityId },
    });

    res.status(201).json(major);
  },

  async getMajors(req: Request, res: Response): Promise<void> {
    const universityId = getStringParam(req.params.universityId);

    const majors = await prisma.major.findMany({
      where: { universityId },
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { semesters: true } },
      },
    });

    res.json(majors);
  },

  // ─── Semesters ───────────────────────────────────────────────────

  async createSemester(req: Request, res: Response): Promise<void> {
    const { majorId, name, number } = req.body;

    if (!majorId || !name || number === undefined) {
      throw new AppError('majorId, name, and number are required', 400);
    }

    const semester = await prisma.semester.create({
      data: { name, number, majorId },
    });

    res.status(201).json(semester);
  },

  async getSemesters(req: Request, res: Response): Promise<void> {
    const majorId = getStringParam(req.params.majorId);

    const semesters = await prisma.semester.findMany({
      where: { majorId },
      orderBy: { number: 'asc' },
      include: {
        _count: { select: { subjects: true } },
        subjects: {
          take: 5,
          orderBy: { name: 'asc' },
          select: { id: true, name: true, code: true },
        },
      },
    });

    // Map subjects into previewItems for folder cards
    const result = semesters.map((sem: any) => {
      const previewItems = sem.subjects.map((s: any) => ({
        id: s.id,
        title: s.name,
      }));
      const { subjects, ...rest } = sem;
      return { ...rest, previewItems };
    });

    res.json(result);
  },

  // ─── Subjects ────────────────────────────────────────────────────

  async createSubject(req: Request, res: Response): Promise<void> {
    const { semesterId, name, code } = req.body;

    if (!semesterId || !name) {
      throw new AppError('semesterId and name are required', 400);
    }

    // Auto-generate code from name if not provided (e.g. "Data Structures" -> "DS")
    const effectiveCode = code
      ? code.toUpperCase()
      : name.trim().split(/\s+/).map((w: string) => w[0]).join('').toUpperCase();

    const subject = await prisma.subject.create({
      data: { name, code: effectiveCode, semesterId },
    });

    res.status(201).json(subject);
  },

  async getSubjects(req: Request, res: Response): Promise<void> {
    const semesterId = getStringParam(req.params.semesterId);

    if (!semesterId) {
      res.status(400).json({ error: 'Semester ID is required', retryable: false });
      return;
    }

    const subjects = await prisma.subject.findMany({
      where: { semesterId },
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { materials: { where: { isDeleted: false } } } },
        topics: { orderBy: { name: 'asc' } },
        materials: {
          where: { isDeleted: false },
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: { id: true, title: true, materialType: true },
        },
      },
    });

    // Map materials into previewItems for folder cards
    const result = subjects.map((subj: any) => {
      const previewItems = subj.materials.map((m: any) => ({
        id: m.id,
        title: m.title,
        materialType: m.materialType,
      }));
      const { materials, ...rest } = subj;
      return { ...rest, previewItems };
    });

    res.json(result);
  },

  async getSubjectById(req: Request, res: Response): Promise<void> {
    const subjectId = getStringParam(req.params.subjectId);

    if (!subjectId) {
      throw new AppError('Subject ID is required', 400);
    }

    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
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
        topics: { orderBy: { name: 'asc' } },
        _count: { select: { materials: { where: { isDeleted: false } } } },
      },
    });

    if (!subject) {
      throw new AppError('Subject not found', 404);
    }

    res.json(subject);
  },

  // ─── Topics ──────────────────────────────────────────────────────

  async createTopic(req: Request, res: Response): Promise<void> {
    const { subjectId, name } = req.body;

    if (!subjectId || !name) {
      throw new AppError('subjectId and name are required', 400);
    }

    const topic = await prisma.topic.create({
      data: { name, subjectId },
    });

    res.status(201).json(topic);
  },

  async getTopics(req: Request, res: Response): Promise<void> {
    const subjectId = getStringParam(req.params.subjectId);

    const topics = await prisma.topic.findMany({
      where: { subjectId },
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { materials: true } },
      },
    });

    res.json(topics);
  },

  // ─── Full hierarchy for a university ──────────────────────────────

  async getFullHierarchy(req: Request, res: Response): Promise<void> {
    const universityId = getStringParam(req.params.universityId);

    if (!universityId) {
      throw new AppError('University ID is required', 400);
    }

    // Verify university exists first
    const university = await prisma.university.findUnique({
      where: { id: universityId },
      select: { id: true },
    });

    if (!university) {
      throw new AppError('University not found', 404);
    }

    let hierarchy;
    try {
      hierarchy = await withDbRetry(() =>
        prisma.major.findMany({
          where: { universityId },
          orderBy: { name: 'asc' },
          include: {
            semesters: {
              orderBy: { number: 'asc' },
              include: {
                subjects: {
                  orderBy: { name: 'asc' },
                  include: {
                    _count: { select: { materials: { where: { isDeleted: false } } } },
                  },
                },
              },
            },
          },
        })
      );
    } catch (dbError: any) {
      if (isTransientDbError(dbError)) {
        console.error('Transient DB error fetching hierarchy:', universityId, dbError?.message);
        throw new AppError('Database temporarily unavailable. Please try again.', 503);
      }
      console.error('DB error fetching hierarchy:', universityId, dbError?.message);
      throw new AppError('Failed to fetch university structure.', 500);
    }

    res.json(hierarchy);
  },

  // ─── Check if university has any structure (for first-time upload flow) ────

  async checkUniversityStructure(req: Request, res: Response): Promise<void> {
    const universityId = getStringParam(req.params.universityId);

    const majorCount = await prisma.major.count({ where: { universityId } });

    // If no majors at all, it's the first time
    if (majorCount === 0) {
      res.json({ hasStructure: false, majorCount: 0, message: 'No structure found. Please set up your university structure.' });
      return;
    }

    res.json({ hasStructure: true, majorCount });
  },

  // ─── Create full structure in one go (major + semester + subject) ────────

  async createFullStructure(req: Request, res: Response): Promise<void> {
    const { universityId, majorName, majorCode, semesterNumber, semesterName, subjectName, subjectCode } = req.body;

    if (!universityId || !majorName || !majorCode || !semesterNumber || !subjectName) {
      throw new AppError('All fields are required: universityId, majorName, majorCode, semesterNumber, subjectName', 400);
    }

    // Auto-generate subject code from name if not provided
    const effectiveSubjectCode = subjectCode
      ? subjectCode.toUpperCase()
      : subjectName.trim().split(/\s+/).map((w: string) => w[0]).join('').toUpperCase();

    const effectiveSemesterName = semesterName || `Semester ${semesterNumber}`;

    // Check university exists
    const university = await prisma.university.findUnique({ where: { id: universityId } });
    if (!university) throw new AppError('University not found', 404);

    // Create or find major
    let major = await prisma.major.findUnique({
      where: { universityId_code: { universityId, code: majorCode.toUpperCase() } },
    });
    if (!major) {
      major = await prisma.major.create({
        data: { name: majorName, code: majorCode.toUpperCase(), universityId },
      });
    }

    // Create or find semester
    let semester = await prisma.semester.findUnique({
      where: { majorId_number: { majorId: major.id, number: parseInt(semesterNumber) } },
    });
    if (!semester) {
      semester = await prisma.semester.create({
        data: { name: effectiveSemesterName, number: parseInt(semesterNumber), majorId: major.id },
      });
    }

    // Create or find subject
    let subject = await prisma.subject.findUnique({
      where: { semesterId_code: { semesterId: semester.id, code: effectiveSubjectCode } },
    });
    if (!subject) {
      subject = await prisma.subject.create({
        data: { name: subjectName, code: effectiveSubjectCode, semesterId: semester.id },
      });
    }

    res.status(201).json({
      message: 'Structure created successfully',
      major: { id: major.id, name: major.name, code: major.code },
      semester: { id: semester.id, name: semester.name, number: semester.number },
      subject: { id: subject.id, name: subject.name, code: subject.code },
      university: { id: university.id, name: university.name, slug: university.slug },
    });
  },

  // ─── Delete Major ────────────────────────────────────────────────

  async deleteMajor(req: Request, res: Response): Promise<void> {
    const majorId = getStringParam(req.params.majorId);

    const major = await prisma.major.findUnique({
      where: { id: majorId },
      select: { id: true, universityId: true, name: true },
    });
    if (!major) throw new AppError('Major not found', 404);

    // Only CLASS_REP / ADMIN can delete
    if (!ROLES_THAT_CAN_DELETE.includes(req.user!.role)) {
      throw new AppError('Only Class Representatives or Admins can delete', 403);
    }

    // Must belong to same university
    if (req.user!.universityId !== major.universityId && req.user!.role !== 'ADMIN') {
      throw new AppError('You can only delete within your own university', 403);
    }

    await prisma.major.delete({ where: { id: majorId } });

    await activityService.log({
      action: 'DELETE_MAJOR',
      userId: req.user!.userId,
      universityId: major.universityId,
      metadata: { majorName: major.name },
    });

    res.json({ message: 'Major deleted' });
  },

  // ─── Delete Semester ─────────────────────────────────────────────

  async deleteSemester(req: Request, res: Response): Promise<void> {
    const semesterId = getStringParam(req.params.semesterId);

    const semester = await prisma.semester.findUnique({
      where: { id: semesterId },
      include: { major: { select: { universityId: true } } },
    });
    if (!semester) throw new AppError('Semester not found', 404);

    if (!ROLES_THAT_CAN_DELETE.includes(req.user!.role)) {
      throw new AppError('Only Class Representatives or Admins can delete', 403);
    }

    if (req.user!.universityId !== semester.major.universityId && req.user!.role !== 'ADMIN') {
      throw new AppError('You can only delete within your own university', 403);
    }

    await prisma.semester.delete({ where: { id: semesterId } });

    await activityService.log({
      action: 'DELETE_SEMESTER',
      userId: req.user!.userId,
      universityId: semester.major.universityId,
      metadata: { semesterName: semester.name },
    });

    res.json({ message: 'Semester deleted' });
  },

  // ─── Delete Subject ──────────────────────────────────────────────

  async deleteSubject(req: Request, res: Response): Promise<void> {
    const subjectId = getStringParam(req.params.subjectId);

    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
      include: { semester: { include: { major: { select: { universityId: true } } } } },
    });
    if (!subject) throw new AppError('Subject not found', 404);

    if (!ROLES_THAT_CAN_DELETE.includes(req.user!.role)) {
      throw new AppError('Only Class Representatives or Admins can delete', 403);
    }

    const universityId = subject.semester.major.universityId;
    if (req.user!.universityId !== universityId && req.user!.role !== 'ADMIN') {
      throw new AppError('You can only delete within your own university', 403);
    }

    await prisma.subject.delete({ where: { id: subjectId } });

    await activityService.log({
      action: 'DELETE_SUBJECT',
      userId: req.user!.userId,
      universityId,
      metadata: { subjectName: subject.name },
    });

    res.json({ message: 'Subject deleted' });
  },
};
