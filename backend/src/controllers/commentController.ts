import { Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { activityService } from '../services/activityService';
import { notificationService } from '../services/notificationService';

const AUTHOR_SELECT = {
  id: true,
  displayName: true,
  avatarUrl: true,
  role: true,
  contributionScore: true,
};

export const commentController = {
  // GET /api/comments/material/:materialId
  async listByMaterial(req: Request, res: Response, next: NextFunction) {
    try {
      const materialId = req.params.materialId as string;
      const userId = (req as any).user?.userId as string | undefined;

      // Fetch top-level comments only; replies are nested in
      const comments = await prisma.comment.findMany({
        where: { materialId, parentId: null },
        orderBy: { createdAt: 'asc' },
        include: {
          author: { select: AUTHOR_SELECT },
          replies: {
            where: { isDeleted: false },
            orderBy: { createdAt: 'asc' },
            include: {
              author: { select: AUTHOR_SELECT },
              upvotes: userId ? { where: { userId } } : false,
              _count: { select: { upvotes: true } },
            },
          },
          upvotes: userId ? { where: { userId } } : false,
          _count: { select: { upvotes: true, replies: true } },
        },
      });

      // Flag hasUpvoted per comment for the requesting user
      const annotate = (c: any) => ({
        ...c,
        hasUpvoted: userId ? (c.upvotes?.length > 0) : false,
        upvoteCount: c._count?.upvotes ?? c.upvoteCount,
        replies: (c.replies || []).map((r: any) => ({
          ...r,
          hasUpvoted: userId ? (r.upvotes?.length > 0) : false,
          upvoteCount: r._count?.upvotes ?? r.upvoteCount,
        })),
      });

      const total = await prisma.comment.count({
        where: { materialId, isDeleted: false },
      });

      res.json({ comments: comments.map(annotate), total });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/comments
  async createComment(req: Request, res: Response, next: NextFunction) {
    try {
      const authorId = (req as any).user?.userId as string;
      const { materialId, content, parentId } = req.body;

      if (!materialId || !content?.trim()) {
        return res.status(400).json({ error: 'materialId and content are required' });
      }
      if (content.trim().length > 2000) {
        return res.status(400).json({ error: 'Comment must be 2000 characters or less' });
      }

      // Verify material exists
      const material = await prisma.material.findUnique({
        where: { id: materialId, isDeleted: false },
        include: { subject: { include: { semester: { include: { major: { include: { university: true } } } } } } },
      }) as any;
      if (!material) return res.status(404).json({ error: 'Material not found' });

      // If reply, verify parent exists and belongs to same material
      let parentAuthorId: string | null = null;
      if (parentId) {
        const parent = await prisma.comment.findUnique({
          where: { id: parentId as string },
        });
        if (!parent || parent.materialId !== materialId) {
          return res.status(400).json({ error: 'Invalid parent comment' });
        }
        if (parent.parentId) {
          return res.status(400).json({ error: 'Replies cannot be nested deeper than one level' });
        }
        parentAuthorId = parent.authorId;
      }

      const comment = await prisma.comment.create({
        data: {
          materialId,
          authorId,
          content: content.trim(),
          parentId: parentId || null,
        },
        include: {
          author: { select: AUTHOR_SELECT },
          _count: { select: { upvotes: true, replies: true } },
        },
      });

      const universityId = material.subject.semester.major.university.id;
      await activityService.log({
        action: 'COMMENT_CREATE',
        userId: authorId,
        universityId,
        materialId,
        metadata: { commentId: comment.id, parentId: parentId || null },
      });

      // Notifications
      const univ = material.subject.semester.major.university as any;
      const matLink = `/university/${univ.slug}/${material.subject.semester.major.id}/${material.subject.semester.id}/${material.subject.id}/material/${materialId}`;

      if (parentId && parentAuthorId) {
        // Notify original commenter about the reply
        await notificationService.create({
          userId: parentAuthorId,
          type: 'REPLY',
          title: 'New reply to your comment',
          body: `Someone replied to your comment on "${material.title}"`,
          link: matLink,
          actorId: authorId,
          materialId,
        });
      }

      // Notify material uploader about the comment (if not the author, and not already notified as parent author)
      if (material.uploaderId !== authorId && material.uploaderId !== parentAuthorId) {
        await notificationService.create({
          userId: material.uploaderId,
          type: 'COMMENT',
          title: 'New comment on your file',
          body: `Someone commented on "${material.title}"`,
          link: matLink,
          actorId: authorId,
          materialId,
        });
      }

      res.status(201).json({ comment: { ...comment, hasUpvoted: false } });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/comments/:commentId/upvote
  async toggleUpvote(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.userId as string;
      const commentId = req.params.commentId as string;

      const comment = await prisma.comment.findUnique({
        where: { id: commentId, isDeleted: false },
      });
      if (!comment) return res.status(404).json({ error: 'Comment not found' });

      const existing = await prisma.commentUpvote.findUnique({
        where: { commentId_userId: { commentId, userId } },
      });

      let upvoted: boolean;
      if (existing) {
        await prisma.$transaction([
          prisma.commentUpvote.delete({ where: { id: existing.id } }),
          prisma.comment.update({
            where: { id: commentId },
            data: { upvoteCount: { decrement: 1 } },
          }),
        ]);
        upvoted = false;
      } else {
        await prisma.$transaction([
          prisma.commentUpvote.create({ data: { commentId, userId } }),
          prisma.comment.update({
            where: { id: commentId },
            data: { upvoteCount: { increment: 1 } },
          }),
        ]);
        upvoted = true;
      }

      const updated = await prisma.comment.findUnique({ where: { id: commentId } });
      res.json({ upvoted, upvoteCount: updated?.upvoteCount ?? 0 });
    } catch (err) {
      next(err);
    }
  },

  // DELETE /api/comments/:commentId
  async deleteComment(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.userId as string;
      const user = (req as any).user;
      const commentId = req.params.commentId as string;

      const comment = await prisma.comment.findUnique({
        where: { id: commentId },
        include: {
          material: {
            include: { subject: { include: { semester: { include: { major: { include: { university: true } } } } } } },
          },
        },
      }) as any;
      if (!comment) return res.status(404).json({ error: 'Comment not found' });
      if (comment.isDeleted) return res.status(400).json({ error: 'Already deleted' });

      const privileged = ['ADMIN', 'MODERATOR', 'CLASS_REP'].includes(user.role);
      if (comment.authorId !== userId && !privileged) {
        return res.status(403).json({ error: 'You can only delete your own comments' });
      }

      await prisma.comment.update({
        where: { id: commentId },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedById: userId,
          content: '[deleted]',
        },
      });

      const universityId = comment.material.subject.semester.major.university.id;
      await activityService.log({
        action: 'COMMENT_DELETE',
        userId,
        universityId,
        materialId: comment.materialId,
        metadata: { commentId },
      });

      res.json({ message: 'Comment deleted' });
    } catch (err) {
      next(err);
    }
  },

  // PATCH /api/comments/:commentId
  async editComment(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.userId as string;
      const commentId = req.params.commentId as string;
      const { content } = req.body;

      if (!content?.trim()) return res.status(400).json({ error: 'Content is required' });
      if (content.trim().length > 2000) return res.status(400).json({ error: 'Comment must be 2000 characters or less' });

      const comment = await prisma.comment.findUnique({ where: { id: commentId } });
      if (!comment || comment.isDeleted) return res.status(404).json({ error: 'Comment not found' });
      if (comment.authorId !== userId) return res.status(403).json({ error: 'You can only edit your own comments' });

      // Allow editing within 15 minutes
      const ageMs = Date.now() - new Date(comment.createdAt).getTime();
      if (ageMs > 15 * 60 * 1000) {
        return res.status(403).json({ error: 'Comments can only be edited within 15 minutes of posting' });
      }

      const updated = await prisma.comment.update({
        where: { id: commentId },
        data: { content: content.trim() },
        include: { author: { select: AUTHOR_SELECT } },
      });

      res.json({ comment: updated });
    } catch (err) {
      next(err);
    }
  },
};
