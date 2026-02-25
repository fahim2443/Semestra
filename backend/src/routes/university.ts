import { Router } from 'express';
import { universityController } from '../controllers/universityController';
import { authenticate, requireRole, optionalAuth, requireUniversityAccess } from '../middleware/auth';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

router.get('/predefined', wrap(universityController.listPredefined));
router.get('/group-stats', wrap(universityController.groupStats));
router.get('/', wrap(universityController.list));
router.get('/:slug', optionalAuth, requireUniversityAccess, wrap(universityController.getBySlug));
router.post('/', authenticate, requireRole('ADMIN'), wrap(universityController.create));
router.post('/create-group', optionalAuth, wrap(universityController.createGroup));
router.put('/:id', authenticate, requireRole('ADMIN'), wrap(universityController.update));
router.patch('/:slug/settings', authenticate, requireRole('CLASS_REP'), wrap(universityController.updateSettings));

// Delete voting
router.post('/:id/vote-delete', authenticate, wrap(universityController.voteDelete));
router.get('/:id/vote-delete', authenticate, wrap(universityController.getDeleteVoteStatus));

// Storage usage
router.get('/:id/storage', authenticate, wrap(universityController.getStorageUsage));

export default router;
