import { Router } from 'express';
import { structureController } from '../controllers/structureController';
import { downloadController } from '../controllers/downloadController';
import { authenticate, requireRole, requireVerified, optionalAuth, requireUniversityAccess, requireUniversityMember } from '../middleware/auth';

const router = Router();
const wrap = (fn: Function) => (req: any, res: any, next: any) => fn(req, res, next).catch(next);

// Majors
router.get('/majors/:universityId', optionalAuth, requireUniversityAccess, wrap(structureController.getMajors));
router.post('/majors', authenticate, requireVerified, requireUniversityMember, wrap(structureController.createMajor));
router.delete('/majors/:majorId', authenticate, requireVerified, wrap(structureController.deleteMajor));

// Majors download
router.get('/majors/:majorId/download', authenticate, wrap(downloadController.downloadMajor));

// Semesters
router.get('/semesters/:majorId', wrap(structureController.getSemesters));
router.post('/semesters', authenticate, requireVerified, requireUniversityMember, wrap(structureController.createSemester));
router.delete('/semesters/:semesterId', authenticate, requireVerified, wrap(structureController.deleteSemester));

// Semesters download
router.get('/semesters/:semesterId/download', authenticate, wrap(downloadController.downloadSemester));

// Subjects
router.get('/subjects/:semesterId', wrap(structureController.getSubjects));
router.get('/subject/:subjectId', wrap(structureController.getSubjectById));
router.post('/subjects', authenticate, requireVerified, requireUniversityMember, wrap(structureController.createSubject));
router.delete('/subjects/:subjectId', authenticate, requireVerified, wrap(structureController.deleteSubject));

// Subjects download
router.get('/subjects/:subjectId/download', authenticate, wrap(downloadController.downloadSubject));

// Topics
router.get('/topics/:subjectId', wrap(structureController.getTopics));
router.post('/topics', authenticate, requireVerified, requireUniversityMember, wrap(structureController.createTopic));

// Full hierarchy
router.get('/hierarchy/:universityId', optionalAuth, requireUniversityAccess, wrap(structureController.getFullHierarchy));

// Check if university has structure (for first-time upload flow)
router.get('/check-structure/:universityId', authenticate, wrap(structureController.checkUniversityStructure));

// Create full structure in one go (major + semester + subject)
router.post('/create-full', authenticate, requireVerified, requireUniversityMember, wrap(structureController.createFullStructure));

export default router;

