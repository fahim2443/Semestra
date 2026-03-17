import { Request, Response } from 'express';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';

export const authController = {
  async checkDomain(req: Request, res: Response): Promise<void> {
    const domain = (req.query.domain as string)?.toLowerCase();
    if (!domain) {
      throw new AppError('domain query parameter is required', 400);
    }

    const university = await prisma.university.findUnique({
      where: { emailDomain: domain },
      select: { id: true, name: true, slug: true, viewAccess: true },
    });

    res.json({
      exists: !!university,
      university: university || null,
      domain,
    });
  },

  async getProfile(req: Request, res: Response): Promise<void> {
    if (!req.user?.userId) {
      throw new AppError('Authentication required', 401);
    }

    let user;
    try {
      user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: {
          id: true,
          email: true,
          displayName: true,
          role: true,
          isVerified: true,
          contributionScore: true,
          avatarUrl: true,
          createdAt: true,
          university: {
            select: { id: true, name: true, slug: true },
          },
          major: {
            select: { id: true, name: true, code: true },
          },
          _count: {
            select: {
              materials: { where: { isDeleted: false } },
              upvotes: true,
            },
          },
        },
      });
    } catch (dbError: any) {
      console.error('Database error fetching profile:', req.user.userId, dbError?.message);
      throw new AppError('Unable to fetch profile. Please try again.', 503);
    }

    if (!user) {
      throw new AppError('User not found', 404);
    }

    res.json(user);
  },

  async getPublicProfile(req: Request, res: Response): Promise<void> {
    const userId = req.params.userId as string;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        displayName: true,
        role: true,
        isVerified: true,
        contributionScore: true,
        avatarUrl: true,
        createdAt: true,
        university: {
          select: { id: true, name: true, slug: true },
        },
        major: {
          select: { id: true, name: true, code: true },
        },
        _count: {
          select: {
            materials: { where: { isDeleted: false } },
            upvotes: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    res.json(user);
  },

  async setMajor(req: Request, res: Response): Promise<void> {
    const { majorId } = req.body;
    if (!majorId) {
      throw new AppError('majorId is required', 400);
    }

    // Verify major exists and belongs to the user's university
    const major = await prisma.major.findUnique({
      where: { id: majorId },
      select: { id: true, universityId: true, name: true, code: true },
    });

    if (!major) {
      throw new AppError('Major not found', 404);
    }

    if (major.universityId !== req.user!.universityId) {
      throw new AppError('This major does not belong to your university', 403);
    }

    await prisma.user.update({
      where: { id: req.user!.userId },
      data: { majorId },
    });

    res.json({ message: 'Major updated', major: { id: major.id, name: major.name, code: major.code } });
  },
};
