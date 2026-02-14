import { Router } from 'express';
import { searchController } from '../controllers/searchController';
import { optionalAuth } from '../middleware/auth';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

router.get('/', optionalAuth, wrap(searchController.search));

export default router;
