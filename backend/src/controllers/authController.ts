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
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        isVerified: true,
        isVerifiedUploader: true,
        contributionScore: true,
        avatarUrl: true,
        createdAt: true,
        university: {
          select: { id: true, name: true, slug: true },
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
};
