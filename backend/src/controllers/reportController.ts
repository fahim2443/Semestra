import { Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { activityService } from '../services/activityService';

const REASON_LABELS: Record<string, string> = {
  WRONG_COURSE: 'Wrong course / misclassified',
  SPAM: 'Spam or irrelevant',
  COPYRIGHT: 'Copyright violation',
  OTHER: 'Other',
};

export const reportController = {
  // POST /api/reports
  async createReport(req: Request, res: Response, next: NextFunction) {
    try {
      const reporterId = (req as any).user?.userId as string;
      const { materialId, reason, description } = req.body;

      const validReasons = ['WRONG_COURSE', 'SPAM', 'COPYRIGHT', 'OTHER'];
      if (!materialId || !reason || !validReasons.includes(reason)) {
        return res.status(400).json({ error: 'materialId and a valid reason are required' });
      }
      if (description && description.length > 1000) {
        return res.status(400).json({ error: 'Description must be 1000 characters or less' });
      }

      const material = await prisma.material.findUnique({
        where: { id: materialId, isDeleted: false },
        include: {
          subject: { include: { semester: { include: { major: { include: { university: true } } } } } },
        },
      }) as any;
      if (!material) return res.status(404).json({ error: 'Material not found' });

      // Upsert: update if they already reported the same material
      const report = await (prisma as any).report.upsert({
        where: { materialId_reporterId: { materialId, reporterId } },
        update: { reason, description: description?.trim() || null, status: 'PENDING', reviewedById: null, reviewedAt: null, reviewNote: null },
        create: { materialId, reporterId, reason, description: description?.trim() || null },
      });

      const universityId = material.subject.semester.major.university.id;
      await activityService.log({
        action: 'REPORT_CREATE',
        userId: reporterId,
        universityId,
        materialId,
        metadata: { reportId: report.id, reason },
      });

      res.status(201).json({ report, message: 'Report submitted successfully. An admin will review it shortly.' });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/reports  (admin/moderator only)
  async listReports(req: Request, res: Response, next: NextFunction) {
    try {
      const { status = 'PENDING', page = '1', limit = '20', materialId } = req.query as Record<string, string>;
      const skip = (parseInt(page) - 1) * parseInt(limit);

      const where: any = {};
      if (status && status !== 'ALL') where.status = status;
      if (materialId) where.materialId = materialId;

      const [reports, total] = await Promise.all([
        (prisma as any).report.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: parseInt(limit),
          include: {
            reporter: { select: { id: true, displayName: true, email: true, avatarUrl: true, role: true } },
            reviewedBy: { select: { id: true, displayName: true } },
            material: {
              select: {
                id: true,
                title: true,
                materialType: true,
                isDeleted: true,
                subject: {
                  select: {
                    name: true,
                    semester: { select: { name: true, major: { select: { name: true, university: { select: { name: true, slug: true } } } } } },
                  },
                },
                uploader: { select: { id: true, displayName: true, email: true } },
              },
            },
          },
        }),
        (prisma as any).report.count({ where }),
      ]);

      // Counts per status for the badge
      const [pendingCount, approvedCount, dismissedCount] = await Promise.all([
        (prisma as any).report.count({ where: { status: 'PENDING' } }),
        (prisma as any).report.count({ where: { status: 'APPROVED' } }),
        (prisma as any).report.count({ where: { status: 'DISMISSED' } }),
      ]);

      res.json({
        reports,
        total,
        page: parseInt(page),
        totalPages: Math.ceil(total / parseInt(limit)),
        counts: { PENDING: pendingCount, APPROVED: approvedCount, DISMISSED: dismissedCount },
      });
    } catch (err) {
      next(err);
    }
  },

  // PATCH /api/reports/:reportId/review  (admin/moderator only)
  async reviewReport(req: Request, res: Response, next: NextFunction) {
    try {
      const reviewerId = (req as any).user?.userId as string;
      const { reportId } = req.params;
      const { action, reviewNote, deleteFile } = req.body; // action: 'approve' | 'dismiss'

      if (!['approve', 'dismiss'].includes(action)) {
        return res.status(400).json({ error: 'action must be "approve" or "dismiss"' });
      }

      const report = await (prisma as any).report.findUnique({
        where: { id: reportId },
        include: {
          material: {
            include: {
              subject: { include: { semester: { include: { major: { include: { university: true } } } } } },
            },
          },
        },
      }) as any;
      if (!report) return res.status(404).json({ error: 'Report not found' });

      const newStatus = action === 'approve' ? 'APPROVED' : 'DISMISSED';

      await (prisma as any).report.update({
        where: { id: reportId },
        data: {
          status: newStatus,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
          reviewNote: reviewNote?.trim() || null,
        },
      });

      // If approving and deleteFile requested, soft-delete the material
      if (action === 'approve' && deleteFile) {
        await prisma.material.update({
          where: { id: report.materialId },
          data: { isDeleted: true, deletedAt: new Date(), deletedById: reviewerId },
        });
      }

      const universityId = report.material.subject.semester.major.university.id;
      await activityService.log({
        action: 'REPORT_REVIEW',
        userId: reviewerId,
        universityId,
        materialId: report.materialId,
        metadata: { reportId, decision: newStatus, deleteFile: !!deleteFile },
      });

      res.json({ message: `Report ${newStatus.toLowerCase()}.` + (action === 'approve' && deleteFile ? ' Material has been removed.' : '') });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/reports/check/:materialId  (any logged-in user, check own report)
  async checkReport(req: Request, res: Response, next: NextFunction) {
    try {
      const reporterId = (req as any).user?.userId as string;
      const materialIdParam = req.params.materialId;
      const materialId = Array.isArray(materialIdParam) ? materialIdParam[0] : materialIdParam;

      if (!reporterId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!materialId) {
        return res.status(400).json({ error: 'materialId is required' });
      }

      // Check if material exists first
      const material = await prisma.material.findUnique({
        where: { id: materialId },
        select: { id: true, isDeleted: true },
      });

      if (!material) {
        return res.status(404).json({ error: 'Material not found', reported: false, report: null });
      }

      if (material.isDeleted) {
        return res.status(410).json({ error: 'Material has been deleted', reported: false, report: null });
      }

      const report = await (prisma as any).report.findUnique({
        where: { materialId_reporterId: { materialId, reporterId } },
      });

      res.json({ reported: !!report, report: report || null });
    } catch (err) {
      next(err);
    }
  },
};
