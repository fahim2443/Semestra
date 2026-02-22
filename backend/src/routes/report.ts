import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { reportController } from '../controllers/reportController';

const router = Router();

// All report routes require auth
router.use(authenticate);

router.post('/', reportController.createReport);
router.get('/check/:materialId', reportController.checkReport);

// Admin/moderator routes
router.get('/', reportController.listReports);
router.patch('/:reportId/review', reportController.reviewReport);

export default router;
