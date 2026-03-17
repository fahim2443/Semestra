import { Request, Response } from 'express';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { notificationService } from '../services/notificationService';

const VALID_ROLES = ['STUDENT', 'CLASS_REP', 'UNI_ADMIN', 'ADMIN'];
const SUPER_ADMIN_EMAIL = (process.env.SUPER_ADMIN_EMAIL || 'fahim2443@gmail.com').toLowerCase();

export const adminController = {
  /**
   * List all users (ADMIN+ only)
   * GET /api/admin/users?page=1&limit=20&search=&universityId=
   */
  async listUsers(req: Request, res: Response): Promise<void> {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
    const search = (req.query.search as string)?.trim();
    const universityId = req.query.universityId as string;

    const where: any = {};

    // UNI_ADMIN can only see users within their own major & university
    if (req.user!.role === 'UNI_ADMIN') {
      where.universityId = req.user!.universityId;
      where.majorId = req.user!.majorId;
    } else {
      // ADMIN: Optional filter by university
      if (universityId === 'none') {
        where.universityId = null;
      } else if (universityId) {
        where.universityId = universityId;
      }
    }

    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { displayName: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          displayName: true,
          role: true,
          isVerified: true,
          contributionScore: true,
          avatarUrl: true,
          createdAt: true,
          university: { select: { id: true, name: true, slug: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    res.json({
      users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  },

  /**
   * Update a user's role (ADMIN only)
   * PATCH /api/admin/users/:userId/role
   * Body: { role: 'STUDENT' | 'CLASS_REP' | 'ADMIN' }
   */
  async updateUserRole(req: Request, res: Response): Promise<void> {
    const userId = req.params.userId as string;
    const { role } = req.body;

    if (!role || !VALID_ROLES.includes(role)) {
      throw new AppError(`Invalid role. Must be one of: ${VALID_ROLES.join(', ')}`, 400);
    }

    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      throw new AppError('User not found', 404);
    }

    const targetIsSuperAdmin = targetUser.email.toLowerCase() === SUPER_ADMIN_EMAIL;

    // Single-super-admin policy: only configured email can hold ADMIN.
    if (role === 'ADMIN' && !targetIsSuperAdmin) {
      throw new AppError(`Only ${SUPER_ADMIN_EMAIL} can be assigned ADMIN role`, 403);
    }

    // The configured super admin cannot be downgraded by role edits.
    if (targetIsSuperAdmin && role !== 'ADMIN') {
      throw new AppError(`The super admin (${SUPER_ADMIN_EMAIL}) role cannot be changed`, 403);
    }

    // ADMIN cannot change role of another ADMIN
    if (targetUser.role === 'ADMIN' && targetUser.id !== req.user!.userId) {
      throw new AppError('You cannot change the role of another ADMIN', 403);
    }

    // Cannot change your own role
    if (targetUser.id === req.user!.userId) {
      throw new AppError('You cannot change your own role', 400);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { role },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        university: { select: { id: true, name: true } },
      },
    });

    // Notify the user about their new role
    await notificationService.create({
      userId,
      type: 'ROLE_UPDATED',
      title: 'Your role has been updated',
      body: `Your account role was changed to ${role.replace('_', ' ')}`,
      link: '/profile',
    });

    res.json({ message: `Role updated to ${role}`, user: updated });
  },

  /**
   * Toggle a user's isVerified status (ADMIN only)
   * PATCH /api/admin/users/:userId/verified
   */
  async toggleVerified(req: Request, res: Response): Promise<void> {
    const userId = req.params.userId as string;

    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      throw new AppError('User not found', 404);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { isVerified: !targetUser.isVerified },
      select: {
        id: true,
        email: true,
        displayName: true,
        isVerified: true,
      },
    });

    res.json({
      message: `User ${updated.isVerified ? 'verified' : 'unverified'} successfully`,
      user: updated,
    });
  },

};
