import { Router } from 'express';
import { authController } from '../controllers/authController';
import { authenticate } from '../middleware/auth';

const router = Router();

// Wrap async handlers
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

router.get('/check-domain', wrap(authController.checkDomain));
router.get('/profile', authenticate, wrap(authController.getProfile));

export default router;
