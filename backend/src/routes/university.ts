import { Router } from 'express';
import { universityController } from '../controllers/universityController';
import { authenticate, requireRole, optionalAuth, requireUniversityAccess } from '../middleware/auth';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

router.get('/', wrap(universityController.list));
router.get('/:slug', optionalAuth, requireUniversityAccess, wrap(universityController.getBySlug));
router.post('/', authenticate, requireRole('SUPER_ADMIN'), wrap(universityController.create));
router.post('/create-group', optionalAuth, wrap(universityController.createGroup));
router.put('/:id', authenticate, requireRole('ADMIN', 'SUPER_ADMIN'), wrap(universityController.update));

// Delete voting
router.post('/:id/vote-delete', authenticate, wrap(universityController.voteDelete));
router.get('/:id/vote-delete', authenticate, wrap(universityController.getDeleteVoteStatus));

export default router;
