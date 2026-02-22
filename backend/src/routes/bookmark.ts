import { Router } from 'express';
import { bookmarkController } from '../controllers/bookmarkController';
import { authenticate } from '../middleware/auth';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

router.get('/collections', authenticate, wrap(bookmarkController.listCollections));
router.post('/collections', authenticate, wrap(bookmarkController.createCollection));
router.patch('/collections/:collectionId', authenticate, wrap(bookmarkController.updateCollection));
router.delete('/collections/:collectionId', authenticate, wrap(bookmarkController.deleteCollection));
router.get('/collections/:collectionId/materials', authenticate, wrap(bookmarkController.listCollectionMaterials));

router.post('/toggle', authenticate, wrap(bookmarkController.toggleBookmark));
router.get('/material/:materialId/status', authenticate, wrap(bookmarkController.getMaterialBookmarkStatus));

export default router;
