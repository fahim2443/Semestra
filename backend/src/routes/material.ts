import { Router } from 'express';
import { materialController } from '../controllers/materialController';
import { authenticate, requireVerified, requireRole, optionalAuth } from '../middleware/auth';
import { upload } from '../middleware/upload';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

// Upload material
router.post(
  '/',
  authenticate,
  requireVerified,
  upload.single('file'),
  wrap(materialController.upload)
);

// Batch upload multiple materials
router.post(
  '/batch',
  authenticate,
  requireVerified,
  upload.array('files', 20),  // max 20 files at once
  wrap(materialController.batchUpload)
);

// Update material (with optional new file version)
router.put(
  '/:materialId',
  authenticate,
  requireVerified,
  upload.single('file'),
  wrap(materialController.update)
);

// Soft delete
router.delete('/:materialId', authenticate, wrap(materialController.softDelete));

// Restore
router.post('/:materialId/restore', authenticate, wrap(materialController.restore));

// Permanent delete (admin only)
router.delete(
  '/:materialId/permanent',
  authenticate,
  requireRole('ADMIN'),
  wrap(materialController.permanentDelete)
);

// Get material by ID
router.get('/:materialId', optionalAuth, wrap(materialController.getById));

// List materials for subject
router.get('/subject/:subjectId', optionalAuth, wrap(materialController.listBySubject));

// Question papers for subject
router.get('/subject/:subjectId/question-papers', optionalAuth, wrap(materialController.getQuestionPapers));

// Toggle upvote
router.post('/:materialId/upvote', authenticate, requireVerified, wrap(materialController.toggleUpvote));

// Download
router.post('/:materialId/download', optionalAuth, wrap(materialController.download));

// Version history
router.get('/:materialId/versions', optionalAuth, wrap(materialController.getVersionHistory));

// Activity logs
router.get('/:materialId/logs', authenticate, wrap(materialController.getMaterialLogs));

export default router;
