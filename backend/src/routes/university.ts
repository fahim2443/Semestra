import { Router } from 'express';
import { universityController } from '../controllers/universityController';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

router.get('/', wrap(universityController.list));
router.get('/:slug', wrap(universityController.getBySlug));
router.post('/', authenticate, requireRole('SUPER_ADMIN'), wrap(universityController.create));
router.put('/:id', authenticate, requireRole('ADMIN', 'SUPER_ADMIN'), wrap(universityController.update));

export default router;
