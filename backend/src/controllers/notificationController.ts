import { Request, Response, NextFunction } from 'express';
import prisma from '../config/database';

const PAGE_SIZE = 20;

export const notificationController = {
  // GET /api/notifications?page=1
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.userId as string;
      const page = Math.max(1, parseInt((req.query.page as string) || '1'));
      const skip = (page - 1) * PAGE_SIZE;

      const [notifications, total, unreadCount] = await Promise.all([
        prisma.notification.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          skip,
          take: PAGE_SIZE,
          include: {
            actor: { select: { id: true, displayName: true, avatarUrl: true } },
          },
        }),
        prisma.notification.count({ where: { userId } }),
        prisma.notification.count({ where: { userId, isRead: false } }),
      ]);

      res.json({
        notifications,
        unreadCount,
        total,
        page,
        totalPages: Math.ceil(total / PAGE_SIZE),
      });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/notifications/unread-count
  async unreadCount(req: Request, res: Response, _next: NextFunction) {
    try {
      const userId = (req as any).user?.userId as string;
      if (!userId) {
        res.json({ count: 0 });
        return;
      }
      const count = await prisma.notification.count({
        where: { userId, isRead: false },
      });
      res.json({ count });
    } catch (err: any) {
      // Never crash on unread-count — return 0 gracefully
      console.error('Notification unread-count error:', err?.message || err);
      res.json({ count: 0 });
    }
  },

  // PATCH /api/notifications/:id/read
  async markRead(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.userId as string;
      const id = req.params.id as string;

      const notification = await prisma.notification.findUnique({ where: { id } });
      if (!notification || notification.userId !== userId) {
        return res.status(404).json({ error: 'Notification not found' });
      }

      await prisma.notification.update({
        where: { id },
        data: { isRead: true },
      });

      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  },

  // PATCH /api/notifications/read-all
  async markAllRead(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.userId as string;

      await prisma.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true },
      });

      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  },

  // DELETE /api/notifications/:id
  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.userId as string;
      const id = req.params.id as string;

      const notification = await prisma.notification.findUnique({ where: { id } });
      if (!notification || notification.userId !== userId) {
        return res.status(404).json({ error: 'Notification not found' });
      }

      await prisma.notification.delete({ where: { id } });
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  },
};
