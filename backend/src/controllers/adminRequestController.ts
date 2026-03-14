import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { notificationService } from '../services/notificationService';

/**
 * Super admin email — only this user can approve/reject admin requests
 */
const SUPER_ADMIN_EMAIL = 'fahim2443@gmail.com';

export const adminRequestController = {
  /**
   * POST /api/admin-requests
   * User applies to become a UNI_ADMIN for their major.
   */
  async create(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const { majorId, message } = req.body;

    if (!majorId) {
      throw new AppError('majorId is required', 400);
    }

    // Get user info 
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, universityId: true, majorId: true, role: true, email: true, displayName: true },
    });
    if (!user) throw new AppError('User not found', 404);
    if (!user.universityId) throw new AppError('You must belong to a university to apply for admin', 400);

    // Verify the major belongs to the user's university
    const major = await prisma.major.findUnique({
      where: { id: majorId },
      select: { id: true, universityId: true, name: true, code: true },
    });
    if (!major) throw new AppError('Major not found', 404);
    if (major.universityId !== user.universityId) {
      throw new AppError('This major does not belong to your university', 403);
    }

    // Check if already UNI_ADMIN or ADMIN
    if (user.role === 'ADMIN') {
      throw new AppError('You are already a super admin', 400);
    }
    if (user.role === 'UNI_ADMIN' && user.majorId === majorId) {
      throw new AppError('You are already an admin for this major', 400);
    }

    // Check for existing pending request
    const existing = await prisma.adminRequest.findUnique({
      where: { userId_majorId: { userId, majorId } },
    });
    if (existing && existing.status === 'PENDING') {
      throw new AppError('You already have a pending request for this major', 409);
    }
    if (existing && existing.status === 'APPROVED') {
      throw new AppError('Your admin request for this major was already approved', 409);
    }

    // Create or update the request (allow re-applying after rejection)
    const adminRequest = await prisma.adminRequest.upsert({
      where: { userId_majorId: { userId, majorId } },
      update: { status: 'PENDING', message: message || null, reviewNote: null, reviewedAt: null },
      create: {
        userId,
        universityId: user.universityId,
        majorId,
        message: message || null,
      },
    });

    // Notify super admin
    const superAdmin = await prisma.user.findUnique({ where: { email: SUPER_ADMIN_EMAIL } });
    if (superAdmin) {
      await notificationService.create({
        userId: superAdmin.id,
        type: 'ADMIN_REQUEST',
        title: 'New Admin Request',
        body: `${user.displayName} requested admin access for ${major.name} (${major.code})`,
        link: '/admin?tab=requests',
        actorId: userId,
      });
    }

    res.status(201).json({
      message: 'Admin request submitted. The super admin will review it.',
      request: adminRequest,
    });
  },

  /**
   * GET /api/admin-requests/my
   * Get current user's admin requests
   */
  async getMyRequests(req: Request, res: Response): Promise<void> {
    const requests = await prisma.adminRequest.findMany({
      where: { userId: req.user!.userId },
      include: {
        university: { select: { id: true, name: true, slug: true } },
        major: { select: { id: true, name: true, code: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(requests);
  },

  /**
   * GET /api/admin-requests (ADMIN only — super admin)
   * List all admin requests with filters
   */
  async list(req: Request, res: Response): Promise<void> {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
    const status = req.query.status as string;

    const where: any = {};
    if (status && ['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
      where.status = status;
    }

    try {
      const [requests, total] = await Promise.all([
        prisma.adminRequest.findMany({
          where,
          include: {
            user: {
              select: {
                id: true,
                email: true,
                displayName: true,
                avatarUrl: true,
                role: true,
                isVerified: true,
              },
            },
            university: { select: { id: true, name: true, slug: true } },
            major: { select: { id: true, name: true, code: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.adminRequest.count({ where }),
      ]);

      // Also get counts per status
      const [pendingCount, approvedCount, rejectedCount] = await Promise.all([
        prisma.adminRequest.count({ where: { status: 'PENDING' } }),
        prisma.adminRequest.count({ where: { status: 'APPROVED' } }),
        prisma.adminRequest.count({ where: { status: 'REJECTED' } }),
      ]);

      res.json({
        requests,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        counts: { PENDING: pendingCount, APPROVED: approvedCount, REJECTED: rejectedCount },
      });
    } catch (error: any) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === 'P2021' || error.code === 'P2022')) {
        throw new AppError('Admin requests data is unavailable. Please apply the latest database migrations and retry.', 503);
      }
      throw error;
    }
  },

  /**
   * PATCH /api/admin-requests/:requestId/review (ADMIN only — super admin)
   * Approve or reject an admin request
   */
  async review(req: Request, res: Response): Promise<void> {
    const requestId = req.params.requestId as string;
    const { action, reviewNote } = req.body;

    if (!action || !['approve', 'reject'].includes(action)) {
      throw new AppError('action must be "approve" or "reject"', 400);
    }

    const adminRequest = await prisma.adminRequest.findUnique({
      where: { id: requestId },
      include: {
        user: { select: { id: true, email: true, displayName: true, role: true } },
        major: { select: { id: true, name: true, code: true } },
        university: { select: { id: true, name: true } },
      },
    });

    if (!adminRequest) throw new AppError('Admin request not found', 404);
    if (adminRequest.status !== 'PENDING') {
      throw new AppError(`This request has already been ${adminRequest.status.toLowerCase()}`, 400);
    }

    const newStatus = action === 'approve' ? 'APPROVED' : 'REJECTED';

    // Update request status
    await prisma.adminRequest.update({
      where: { id: requestId },
      data: {
        status: newStatus,
        reviewNote: reviewNote || null,
        reviewedAt: new Date(),
      },
    });

    if (action === 'approve') {
      // Check if there's already a UNI_ADMIN for this major
      const existingAdmin = await prisma.user.findFirst({
        where: {
          role: 'UNI_ADMIN',
          majorId: adminRequest.majorId,
          universityId: adminRequest.universityId,
        },
      });

      if (existingAdmin) {
        // Downgrade the existing admin
        await prisma.user.update({
          where: { id: existingAdmin.id },
          data: { role: 'STUDENT' },
        });
      }

      // Promote user to UNI_ADMIN and set their major
      await prisma.user.update({
        where: { id: adminRequest.userId },
        data: {
          role: 'UNI_ADMIN',
          majorId: adminRequest.majorId,
        },
      });

      await notificationService.create({
        userId: adminRequest.userId,
        type: 'ROLE_UPDATED',
        title: 'Admin Request Approved!',
        body: `You are now the admin for ${adminRequest.major.name} (${adminRequest.major.code}) at ${adminRequest.university.name}`,
        link: '/profile',
      });
    } else {
      await notificationService.create({
        userId: adminRequest.userId,
        type: 'ROLE_UPDATED',
        title: 'Admin Request Rejected',
        body: `Your request to become admin for ${adminRequest.major.name} was not approved.${reviewNote ? ` Note: ${reviewNote}` : ''}`,
        link: '/profile',
      });
    }

    res.json({
      message: `Admin request ${newStatus.toLowerCase()} successfully`,
    });
  },
};
