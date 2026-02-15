import { Router } from 'express';
import { structureController } from '../controllers/structureController';
import { authenticate, requireRole, requireVerified, optionalAuth, requireUniversityAccess, requireUniversityMember } from '../middleware/auth';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

// Majors
router.get('/majors/:universityId', optionalAuth, requireUniversityAccess, wrap(structureController.getMajors));
router.post('/majors', authenticate, requireVerified, requireUniversityMember, wrap(structureController.createMajor));
router.delete('/majors/:majorId', authenticate, requireVerified, wrap(structureController.deleteMajor));

// Semesters
router.get('/semesters/:majorId', wrap(structureController.getSemesters));
router.post('/semesters', authenticate, requireVerified, requireUniversityMember, wrap(structureController.createSemester));
router.delete('/semesters/:semesterId', authenticate, requireVerified, wrap(structureController.deleteSemester));

// Subjects
router.get('/subjects/:semesterId', wrap(structureController.getSubjects));
router.get('/subject/:subjectId', wrap(structureController.getSubjectById));
router.post('/subjects', authenticate, requireVerified, requireUniversityMember, wrap(structureController.createSubject));
router.delete('/subjects/:subjectId', authenticate, requireVerified, wrap(structureController.deleteSubject));

// Topics
router.get('/topics/:subjectId', wrap(structureController.getTopics));
router.post('/topics', authenticate, requireVerified, requireUniversityMember, wrap(structureController.createTopic));

// Full hierarchy
router.get('/hierarchy/:universityId', optionalAuth, requireUniversityAccess, wrap(structureController.getFullHierarchy));

export default router;
