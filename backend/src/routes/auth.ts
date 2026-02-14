import { Router } from 'express';
import { authController } from '../controllers/authController';
import { authenticate } from '../middleware/auth';

const router = Router();

// Wrap async handlers
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

router.post('/register', wrap(authController.register));
router.post('/login', wrap(authController.login));
router.post('/verify-email', wrap(authController.verifyEmail));
router.post('/resend-otp', wrap(authController.resendOtp));
router.get('/profile', authenticate, wrap(authController.getProfile));

export default router;
