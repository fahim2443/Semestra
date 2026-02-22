import { Router } from 'express';
import { adminController } from '../controllers/adminController';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

// All admin routes require ADMIN
router.use(authenticate, requireRole('ADMIN'));

router.get('/users', wrap(adminController.listUsers));
router.patch('/users/:userId/role', wrap(adminController.updateUserRole));
router.patch('/users/:userId/verified', wrap(adminController.toggleVerified));

export default router;
