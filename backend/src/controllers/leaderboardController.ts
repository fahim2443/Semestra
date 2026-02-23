import { Request, Response } from 'express';
import prisma from '../config/database';
import { scoringService } from '../services/scoringService';
import { activityService } from '../services/activityService';

const getStringParam = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0];
  return value || '';
};

export const leaderboardController = {
  async getGlobalLeaderboard(req: Request, res: Response): Promise<void> {
    const limit = parseInt(req.query.limit as string) || 20;
    const leaderboard = await scoringService.getGlobalLeaderboard(limit);
    res.json({ leaderboard });
  },

  async getLeaderboard(req: Request, res: Response): Promise<void> {
    const universityId = getStringParam(req.params.universityId);
    const limit = parseInt(req.query.limit as string) || 20;

    const [leaderboard, university] = await Promise.all([
      scoringService.getLeaderboard(universityId, limit),
      prisma.university.findUnique({
        where: { id: universityId },
        select: { id: true, name: true, slug: true },
      }),
    ]);

    res.json({ leaderboard, university });
  },

  async getUniversityLogs(req: Request, res: Response): Promise<void> {
    const universityId = getStringParam(req.params.universityId);
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;

    const logs = await activityService.getUniversityLogs(universityId, page, limit);
    res.json(logs);
  },

  async getUserLogs(req: Request, res: Response): Promise<void> {
    // Support /user/me/logs by resolving 'me' to the authenticated user
    let userId = getStringParam(req.params.userId);
    if (!userId || userId === 'me') {
      userId = req.user!.userId;
    }
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;

    const logs = await activityService.getUserLogs(userId, page, limit);
    res.json(logs);
  },
};
