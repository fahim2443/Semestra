import { Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { activityService } from '../services/activityService';
import { scoringService } from '../services/scoringService';
import { notificationService } from '../services/notificationService';

export const requestController = {
  // POST /api/requests – create a material request
  async createRequest(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.id;
      const user = (req as any).user;

      const { subjectId, title, description, materialType, examType, examYear } = req.body;
      if (!subjectId || !title?.trim()) {
        return res.status(400).json({ error: 'subjectId and title are required' });
      }

      // Fetch subject to get university context
      const subject = await prisma.subject.findUnique({
        where: { id: subjectId },
        include: {
          semester: { include: { major: { include: { university: true } } } },
        },
      });
      if (!subject) return res.status(404).json({ error: 'Subject not found' });

      const university = subject.semester.major.university;

      // Restrict to own-university users unless public
      if (
        university.viewAccess === 'UNIVERSITY_ONLY' &&
        user.universityId !== university.id &&
        user.role !== 'ADMIN'
      ) {
        return res.status(403).json({ error: 'You can only request materials in your own university' });
      }

      const materialRequest = await prisma.materialRequest.create({
        data: {
          subjectId,
          requesterId: userId,
          title: title.trim(),
          description: description?.trim() || null,
          materialType: materialType || null,
          examType: examType || null,
          examYear: examYear ? parseInt(examYear, 10) : null,
        },
        include: {
          requester: { select: { id: true, displayName: true, avatarUrl: true } },
          _count: { select: { fulfillments: true } },
        },
      });

      await activityService.log({
        action: 'REQUEST_CREATE',
        userId,
        universityId: university.id,
        metadata: { requestId: materialRequest.id, subjectId, title },
      });

      res.status(201).json({ message: 'Request created successfully', request: materialRequest });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/requests/subject/:subjectId – list requests for a subject
  async listBySubject(req: Request, res: Response, next: NextFunction) {
    try {
      const subjectId = req.params.subjectId as string;
      const status = (req.query.status as string | undefined) ?? 'OPEN';
      const page = req.query.page as string | undefined;
      const limit = req.query.limit as string | undefined;

      const pageNum = parseInt(page ?? '1', 10);
      const limitNum = Math.min(parseInt(limit ?? '20', 10), 50);
      const skip = (pageNum - 1) * limitNum;

      const where: any = { subjectId };
      if (status !== 'all') where.status = status.toUpperCase();

      const [requests, total] = await Promise.all([
        prisma.materialRequest.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limitNum,
          include: {
            requester: { select: { id: true, displayName: true, avatarUrl: true } },
            fulfillments: {
              include: {
                material: {
                  select: {
                    id: true,
                    title: true,
                    materialType: true,
                    fileUrl: true,
                    originalFileName: true,
                    uploader: { select: { id: true, displayName: true } },
                  },
                },
              },
            },
            _count: { select: { fulfillments: true } },
          },
        }),
        prisma.materialRequest.count({ where }),
      ]);

      res.json({
        requests,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
      });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/requests/my – current user's requests
  async getMyRequests(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.id;
      const status = req.query.status as string | undefined;
      const page = req.query.page as string | undefined;
      const limit = req.query.limit as string | undefined;

      const pageNum = parseInt(page ?? '1', 10);
      const limitNum = Math.min(parseInt(limit ?? '20', 10), 50);
      const skip = (pageNum - 1) * limitNum;

      const where: any = { requesterId: userId };
      if (status && status !== 'all') where.status = status.toUpperCase();

      const [requests, total] = await Promise.all([
        prisma.materialRequest.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limitNum,
          include: {
            subject: {
              select: {
                id: true,
                name: true,
                code: true,
                semester: {
                  select: {
                    name: true,
                    major: {
                      select: {
                        name: true,
                        university: { select: { name: true, slug: true } },
                      },
                    },
                  },
                },
              },
            },
            fulfillments: {
              include: {
                material: { select: { id: true, title: true, materialType: true } },
              },
            },
            _count: { select: { fulfillments: true } },
          },
        }),
        prisma.materialRequest.count({ where }),
      ]);

      res.json({
        requests,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
      });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/requests/:requestId/fulfill – link a material to fulfill a request
  async fulfillRequest(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.id as string;
      const user = (req as any).user;
      const requestId = req.params.requestId as string;
      const { materialId } = req.body;

      if (!materialId) return res.status(400).json({ error: 'materialId is required' });

      const materialRequest = await prisma.materialRequest.findUnique({
        where: { id: requestId },
        include: {
          subject: {
            include: { semester: { include: { major: { include: { university: true } } } } },
          },
        },
      }) as any;
      if (!materialRequest) return res.status(404).json({ error: 'Request not found' });
      if (materialRequest.status !== 'OPEN') {
        return res.status(400).json({ error: 'Request is no longer open' });
      }

      const material = await prisma.material.findUnique({
        where: { id: materialId, isDeleted: false },
      });
      if (!material) return res.status(404).json({ error: 'Material not found' });
      if (material.subjectId !== materialRequest.subjectId) {
        return res.status(400).json({ error: 'Material must belong to the same subject as the request' });
      }

      // Only material uploader or admin/moderator/CR may fulfill
      const privileged = ['ADMIN', 'MODERATOR', 'CLASS_REP'].includes(user.role);
      if (material.uploaderId !== userId && !privileged) {
        return res.status(403).json({ error: 'Only the material uploader can fulfill this request' });
      }

      // Idempotency check
      const existing = await prisma.requestFulfillment.findUnique({
        where: { requestId_materialId: { requestId, materialId } },
      });
      if (existing) return res.status(409).json({ error: 'This material already fulfills this request' });

      const [fulfillment] = await prisma.$transaction([
        prisma.requestFulfillment.create({
          data: { requestId: requestId as string, materialId: materialId as string, fulfillerId: userId as string },
        }),
        prisma.materialRequest.update({
          where: { id: requestId as string },
          data: { status: 'FULFILLED', closedAt: new Date() },
        }),
      ] as const);

      // Award points to the actual material uploader (not just whoever is linking it)
      await scoringService.recalculateScore(material.uploaderId);

      const universityId = materialRequest.subject.semester.major.university.id;
      await activityService.log({
        action: 'REQUEST_FULFILL',
        userId,
        universityId,
        materialId,
        metadata: { requestId, requestTitle: materialRequest.title },
      });

      // Notify the requester that their request was fulfilled
      const u = materialRequest.subject.semester.major.university;
      const matLink = `/university/${u.slug}/${materialRequest.subject.semester.major.id}/${materialRequest.subject.semester.id}/${materialRequest.subjectId}/material/${materialId}`;
      await notificationService.create({
        userId: materialRequest.requesterId,
        type: 'REQUEST_FULFILLED',
        title: 'Your material request was fulfilled!',
        body: `A file has been uploaded to fulfil your request: "${materialRequest.title}"`,
        link: matLink,
        actorId: userId,
        materialId,
      });

      res.json({ message: 'Request fulfilled! Points awarded to uploader.', fulfillment });
    } catch (err) {
      next(err);
    }
  },

  // PATCH /api/requests/:requestId/close – close a request without fulfillment
  async closeRequest(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.id as string;
      const user = (req as any).user;
      const requestId = req.params.requestId as string;

      const materialRequest = await prisma.materialRequest.findUnique({
        where: { id: requestId },
        include: {
          subject: {
            include: { semester: { include: { major: { include: { university: true } } } } },
          },
        },
      }) as any;
      if (!materialRequest) return res.status(404).json({ error: 'Request not found' });
      if (materialRequest.status === 'CLOSED') {
        return res.status(400).json({ error: 'Request is already closed' });
      }

      const privileged = ['ADMIN', 'MODERATOR', 'CLASS_REP'].includes(user.role);
      if (materialRequest.requesterId !== userId && !privileged) {
        return res.status(403).json({ error: 'Only the requester or a moderator can close this request' });
      }

      const updated = await prisma.materialRequest.update({
        where: { id: requestId },
        data: { status: 'CLOSED', closedAt: new Date(), closedById: userId },
      });

      const universityId = materialRequest.subject.semester.major.university.id;
      await activityService.log({
        action: 'REQUEST_CLOSE',
        userId,
        universityId,
        metadata: { requestId },
      });

      res.json({ message: 'Request closed', request: updated });
    } catch (err) {
      next(err);
    }
  },
};
