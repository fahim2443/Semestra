import { Request, Response } from 'express';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';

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
      },
    });

    res.json(semesters);
  },

  // ─── Subjects ────────────────────────────────────────────────────

  async createSubject(req: Request, res: Response): Promise<void> {
    const { semesterId, name, code } = req.body;

    if (!semesterId || !name || !code) {
      throw new AppError('semesterId, name, and code are required', 400);
    }

    const subject = await prisma.subject.create({
      data: { name, code: code.toUpperCase(), semesterId },
    });

    res.status(201).json(subject);
  },

  async getSubjects(req: Request, res: Response): Promise<void> {
    const semesterId = getStringParam(req.params.semesterId);

    const subjects = await prisma.subject.findMany({
      where: { semesterId },
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { materials: { where: { isDeleted: false } } } },
        topics: { orderBy: { name: 'asc' } },
      },
    });

    res.json(subjects);
  },

  async getSubjectById(req: Request, res: Response): Promise<void> {
    const subjectId = getStringParam(req.params.subjectId);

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

    const hierarchy = await prisma.major.findMany({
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
    });

    res.json(hierarchy);
  },
};
