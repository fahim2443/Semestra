import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { requestController } from '../controllers/requestController';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

// All request routes require authentication
router.post('/', authenticate, wrap(requestController.createRequest));
router.get('/my', authenticate, wrap(requestController.getMyRequests));
router.get('/subject/:subjectId', wrap(requestController.listBySubject));   // public – no auth needed to view
router.post('/:requestId/fulfill', authenticate, wrap(requestController.fulfillRequest));
router.patch('/:requestId/close', authenticate, wrap(requestController.closeRequest));

export default router;
