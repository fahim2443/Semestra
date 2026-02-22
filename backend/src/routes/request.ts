import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { requestController } from '../controllers/requestController';

const router = Router();

// All request routes require authentication
router.post('/', authenticate, requestController.createRequest);
router.get('/my', authenticate, requestController.getMyRequests);
router.get('/subject/:subjectId', requestController.listBySubject);   // public – no auth needed to view
router.post('/:requestId/fulfill', authenticate, requestController.fulfillRequest);
router.patch('/:requestId/close', authenticate, requestController.closeRequest);

export default router;
