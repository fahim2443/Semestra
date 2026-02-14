import { Router } from 'express';
import { structureController } from '../controllers/structureController';
import { authenticate, requireRole, requireVerified } from '../middleware/auth';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

// Majors
router.get('/majors/:universityId', wrap(structureController.getMajors));
router.post('/majors', authenticate, requireVerified, wrap(structureController.createMajor));

// Semesters
router.get('/semesters/:majorId', wrap(structureController.getSemesters));
router.post('/semesters', authenticate, requireVerified, wrap(structureController.createSemester));

// Subjects
router.get('/subjects/:semesterId', wrap(structureController.getSubjects));
router.get('/subject/:subjectId', wrap(structureController.getSubjectById));
router.post('/subjects', authenticate, requireVerified, wrap(structureController.createSubject));

// Topics
router.get('/topics/:subjectId', wrap(structureController.getTopics));
router.post('/topics', authenticate, requireVerified, wrap(structureController.createTopic));

// Full hierarchy
router.get('/hierarchy/:universityId', wrap(structureController.getFullHierarchy));

export default router;
