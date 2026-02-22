import { Router } from 'express';
import { leaderboardController } from '../controllers/leaderboardController';
import { authenticate, optionalAuth } from '../middleware/auth';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

router.get('/global', optionalAuth, wrap(leaderboardController.getGlobalLeaderboard));
router.get('/:universityId', optionalAuth, wrap(leaderboardController.getLeaderboard));
router.get('/:universityId/logs', authenticate, wrap(leaderboardController.getUniversityLogs));
router.get('/user/:userId/logs', authenticate, wrap(leaderboardController.getUserLogs));
router.get('/user/me/logs', authenticate, wrap(leaderboardController.getUserLogs));

export default router;
