import { Router } from 'express';
import { authenticate, optionalAuth } from '../middleware/auth';
import { commentController } from '../controllers/commentController';

const router = Router();

router.get('/material/:materialId', optionalAuth, commentController.listByMaterial);
router.post('/', authenticate, commentController.createComment);
router.post('/:commentId/upvote', authenticate, commentController.toggleUpvote);
router.patch('/:commentId', authenticate, commentController.editComment);
router.delete('/:commentId', authenticate, commentController.deleteComment);

export default router;
