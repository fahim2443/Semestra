import { Router } from 'express';
import { assignmentController } from '../controllers/assignmentController';
import { authenticate } from '../middleware/auth';

const router = Router();

const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

// Get AI-generated clarifying questions based on subject/topic
router.post('/questions', authenticate, wrap(assignmentController.getQuestions));

// Generate the full assignment (content → humanize → output)
router.post('/generate', authenticate, wrap(assignmentController.generate));

export default router;
