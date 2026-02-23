import { Router } from 'express';
import { authenticate, optionalAuth } from '../middleware/auth';
import { commentController } from '../controllers/commentController';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

router.get('/material/:materialId', optionalAuth, wrap(commentController.listByMaterial));
router.post('/', authenticate, wrap(commentController.createComment));
router.post('/:commentId/upvote', authenticate, wrap(commentController.toggleUpvote));
router.patch('/:commentId', authenticate, wrap(commentController.editComment));
router.delete('/:commentId', authenticate, wrap(commentController.deleteComment));

export default router;
