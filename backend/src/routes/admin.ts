import { Router } from 'express';
import { adminController } from '../controllers/adminController';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

// Admin routes: ADMIN or UNI_ADMIN for users list; ADMIN only for role changes
router.use(authenticate, requireRole('ADMIN', 'UNI_ADMIN'));

router.get('/users', wrap(adminController.listUsers));
router.patch('/users/:userId/role', requireRole('ADMIN'), wrap(adminController.updateUserRole));
router.patch('/users/:userId/verified', requireRole('ADMIN'), wrap(adminController.toggleVerified));

export default router;
