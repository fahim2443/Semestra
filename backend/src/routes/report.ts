import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { reportController } from '../controllers/reportController';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

// All report routes require auth
router.use(authenticate);

router.post('/', wrap(reportController.createReport));
router.get('/check/:materialId', wrap(reportController.checkReport));

// Admin-only routes
router.get('/', requireRole('ADMIN'), wrap(reportController.listReports));
router.patch('/:reportId/review', requireRole('ADMIN'), wrap(reportController.reviewReport));

export default router;
