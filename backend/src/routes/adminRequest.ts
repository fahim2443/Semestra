import { Router } from 'express';
import { adminRequestController } from '../controllers/adminRequestController';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

// Authenticated user endpoints
router.post('/', authenticate, wrap(adminRequestController.create));
router.get('/my', authenticate, wrap(adminRequestController.getMyRequests));

// Super admin endpoints
router.get('/', authenticate, requireRole('ADMIN'), wrap(adminRequestController.list));
router.patch('/:requestId/review', authenticate, requireRole('ADMIN'), wrap(adminRequestController.review));

export default router;
