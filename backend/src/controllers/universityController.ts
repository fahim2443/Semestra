import { Request, Response } from 'express';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';

const getStringParam = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0];
  return value || '';
};

export const universityController = {
  async create(req: Request, res: Response): Promise<void> {
    const { name, slug, emailDomain, viewAccess, description, logoUrl } = req.body;

    if (!name || !slug || !emailDomain) {
      throw new AppError('Name, slug, and emailDomain are required', 400);
    }

    const university = await prisma.university.create({
      data: {
        name,
        slug: slug.toLowerCase(),
        emailDomain: emailDomain.toLowerCase(),
        viewAccess: viewAccess || 'UNIVERSITY_ONLY',
        description,
        logoUrl,
      },
    });

    res.status(201).json(university);
  },

  async list(_req: Request, res: Response): Promise<void> {
    const universities = await prisma.university.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        emailDomain: true,
        viewAccess: true,
        logoUrl: true,
        description: true,
        _count: {
          select: {
            majors: true,
            users: true,
          },
        },
      },
    });

    res.json(universities);
  },

  async getBySlug(req: Request, res: Response): Promise<void> {
    const slug = getStringParam(req.params.slug);

    const university = await prisma.university.findUnique({
      where: { slug },
      include: {
        majors: {
          orderBy: { name: 'asc' },
          include: {
            _count: { select: { semesters: true } },
          },
        },
        _count: {
          select: { users: true },
        },
      },
    });

    if (!university) {
      throw new AppError('University not found', 404);
    }

    res.json(university);
  },

  async update(req: Request, res: Response): Promise<void> {
    const id = getStringParam(req.params.id);
    const { name, viewAccess, description, logoUrl } = req.body;

    const university = await prisma.university.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(viewAccess && { viewAccess }),
        ...(description !== undefined && { description }),
        ...(logoUrl !== undefined && { logoUrl }),
      },
    });

    res.json(university);
  },
};
