import prisma from '../config/database';

type LogAction =
  | 'UPLOAD'
  | 'UPDATE'
  | 'SOFT_DELETE'
  | 'RESTORE'
  | 'PERMANENT_DELETE'
  | 'DOWNLOAD'
  | 'UPVOTE'
  | 'REMOVE_UPVOTE'
  | 'VERSION_CREATE'
  | 'PROFILE_UPDATE'
  | 'DELETE_MAJOR'
  | 'DELETE_SEMESTER'
  | 'DELETE_SUBJECT'
  | 'DELETE_UNIVERSITY_VOTE'
  | 'DELETE_UNIVERSITY'
  | 'REQUEST_CREATE'
  | 'REQUEST_FULFILL'
  | 'REQUEST_CLOSE'
  | 'COMMENT_CREATE'
  | 'COMMENT_DELETE'
  | 'REPORT_CREATE'
  | 'REPORT_REVIEW';

export const activityService = {
  async log(params: {
    action: LogAction;
    userId: string;
    universityId: string;
    materialId?: string;
    metadata?: Record<string, any>;
  }) {
    return prisma.activityLog.create({
      data: {
        action: params.action,
        userId: params.userId,
        universityId: params.universityId,
        materialId: params.materialId,
        metadata: params.metadata ?? undefined,
      },
    });
  },

  async getMaterialLogs(materialId: string, page: number = 1, limit: number = 50) {
    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      prisma.activityLog.findMany({
        where: { materialId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          user: { select: { id: true, email: true, displayName: true } },
        },
      }),
      prisma.activityLog.count({ where: { materialId } }),
    ]);
    return { logs, total, page, limit };
  },

  async getUniversityLogs(universityId: string, page: number = 1, limit: number = 50) {
    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      prisma.activityLog.findMany({
        where: { universityId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          user: { select: { id: true, email: true, displayName: true } },
          material: { select: { id: true, title: true } },
        },
      }),
      prisma.activityLog.count({ where: { universityId } }),
    ]);
    return { logs, total, page, limit };
  },

  async getUserLogs(userId: string, page: number = 1, limit: number = 50) {
    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      prisma.activityLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          material: { select: { id: true, title: true } },
        },
      }),
      prisma.activityLog.count({ where: { userId } }),
    ]);
    return { logs, total, page, limit };
  },
};
