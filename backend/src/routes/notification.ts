import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { notificationController } from '../controllers/notificationController';

const router = Router();

router.use(authenticate);

router.get('/',             notificationController.list);
router.get('/unread-count', notificationController.unreadCount);
router.patch('/read-all',   notificationController.markAllRead);
router.patch('/:id/read',   notificationController.markRead);
router.delete('/:id',       notificationController.remove);

export default router;
