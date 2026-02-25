import prisma from '../config/database';

type NotificationType = 'UPVOTE' | 'COMMENT' | 'REPLY' | 'REQUEST_FULFILLED' | 'ROLE_UPDATED' | 'ADMIN_REQUEST';

interface CreateNotificationParams {
  userId: string;       // recipient
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  actorId?: string;
  materialId?: string;
}

export const notificationService = {
  async create(params: CreateNotificationParams) {
    // Never notify users about their own actions
    if (params.actorId && params.actorId === params.userId) return null;

    return prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        body: params.body,
        link: params.link ?? null,
        actorId: params.actorId ?? null,
        materialId: params.materialId ?? null,
      },
    });
  },
};
