import { Request, Response } from 'express';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { getS3Client } from '../services/storageService';
import archiver from 'archiver';
import { config } from '../config';

const getStringParam = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0];
  return value || '';
};

export const downloadController = {
  // ─── Download Major (all semesters + subjects + materials) ────────────

  async downloadMajor(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const majorId = getStringParam(req.params.majorId);

    // Verify user is verified student/CR/admin
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { isVerified: true, role: true, universityId: true },
    });

    if (!user?.isVerified) {
      throw new AppError('Email verification required', 403);
    }

    const allowedRoles = ['STUDENT', 'CLASS_REP', 'MODERATOR', 'ADMIN'];
    if (!allowedRoles.includes(user.role)) {
      throw new AppError('Download not available for your role', 403);
    }

    // Fetch major with full hierarchy
    const major = await prisma.major.findUnique({
      where: { id: majorId },
      include: {
        university: { select: { id: true, name: true } },
        semesters: {
          include: {
            subjects: {
              include: {
                materials: {
                  where: { isDeleted: false },
                  select: { id: true, title: true, fileUrl: true, originalFileName: true },
                },
              },
            },
          },
          orderBy: { number: 'asc' },
        },
      },
    });

    if (!major) {
      throw new AppError('Major not found', 404);
    }

    // Verify user belongs to this university if it's not public
    if (major.university.id !== user.universityId && user.role !== 'ADMIN') {
      throw new AppError('Access denied to this major', 403);
    }

    // Stream ZIP file
    await streamZipArchive(res, major, 'major');
  },

  // ─── Download Semester (all subjects + materials) ──────────────────────

  async downloadSemester(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const semesterId = getStringParam(req.params.semesterId);

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { isVerified: true, role: true, universityId: true },
    });

    if (!user?.isVerified) {
      throw new AppError('Email verification required', 403);
    }

    const allowedRoles = ['STUDENT', 'CLASS_REP', 'MODERATOR', 'ADMIN'];
    if (!allowedRoles.includes(user.role)) {
      throw new AppError('Download not available for your role', 403);
    }

    const semester = await prisma.semester.findUnique({
      where: { id: semesterId },
      include: {
        major: {
          include: {
            university: { select: { id: true, name: true } },
          },
        },
        subjects: {
          include: {
            materials: {
              where: { isDeleted: false },
              select: { id: true, title: true, fileUrl: true, originalFileName: true },
            },
          },
          orderBy: { name: 'asc' },
        },
      },
    });

    if (!semester) {
      throw new AppError('Semester not found', 404);
    }

    if (semester.major.university.id !== user.universityId && user.role !== 'ADMIN') {
      throw new AppError('Access denied to this semester', 403);
    }

    await streamZipArchive(res, semester, 'semester');
  },

  // ─── Download Subject (all materials) ──────────────────────────────────

  async downloadSubject(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const subjectId = getStringParam(req.params.subjectId);

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { isVerified: true, role: true, universityId: true },
    });

    if (!user?.isVerified) {
      throw new AppError('Email verification required', 403);
    }

    const allowedRoles = ['STUDENT', 'CLASS_REP', 'MODERATOR', 'ADMIN'];
    if (!allowedRoles.includes(user.role)) {
      throw new AppError('Download not available for your role', 403);
    }

    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
      include: {
        semester: {
          include: {
            major: {
              include: {
                university: { select: { id: true, name: true } },
              },
            },
          },
        },
        materials: {
          where: { isDeleted: false },
          select: { id: true, title: true, fileUrl: true, originalFileName: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!subject) {
      throw new AppError('Subject not found', 404);
    }

    if (subject.semester.major.university.id !== user.universityId && user.role !== 'ADMIN') {
      throw new AppError('Access denied to this subject', 403);
    }

    await streamZipArchive(res, subject, 'subject');
  },
};

/**
 * Stream a ZIP archive of materials to the response.
 * Organizes files by folder hierarchy (major → semester → subject).
 */
async function streamZipArchive(res: Response, entity: any, type: 'major' | 'semester' | 'subject'): Promise<void> {
  const archive = archiver('zip', { zlib: { level: 6 } });

  // Generate filename based on entity type
  const filename = generateFilename(entity, type);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  archive.on('error', (err) => {
    console.error('Archive error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to create archive' });
    }
  });

  archive.pipe(res);

  const s3 = getS3Client();

  try {
    if (type === 'major') {
      // major → semester → subject → materials
      for (const sem of entity.semesters || []) {
        for (const subj of sem.subjects || []) {
          const folderPath = `${entity.name}/${sem.name}/${subj.code} ${subj.name}`;
          
          for (const mat of subj.materials || []) {
            await addFileToArchive(archive, s3, mat, folderPath);
          }
        }
      }
    } else if (type === 'semester') {
      // semester → subject → materials
      for (const subj of entity.subjects || []) {
        const folderPath = `${entity.major.name}/${entity.name}/${subj.code} ${subj.name}`;
        
        for (const mat of subj.materials || []) {
          await addFileToArchive(archive, s3, mat, folderPath);
        }
      }
    } else if (type === 'subject') {
      // subject → materials (flat, no folders)
      for (const mat of entity.materials || []) {
        await addFileToArchive(archive, s3, mat, entity.code + ' ' + entity.name);
      }
    }

    await archive.finalize();
  } catch (err) {
    console.error('Error populating archive:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to create archive' });
    }
  }
}

/**
 * Add a single material file to the archive.
 * Downloads from R2 and adds to the archive with sanitized filename.
 */
async function addFileToArchive(
  archive: archiver.Archiver,
  s3Client: any,
  material: { title: string; fileUrl: string; originalFileName: string },
  folderPath: string
): Promise<void> {
  try {
    const storagePath = extractStoragePath(material.fileUrl);
    if (!storagePath) {
      console.warn(`Could not extract storage path from ${material.fileUrl}`);
      return;
    }

    const { GetObjectCommand } = await import('@aws-sdk/client-s3');
    const result = await s3Client.send(
      new GetObjectCommand({
        Bucket: config.r2.bucketName,
        Key: storagePath,
      })
    );

    const sanitizedFilename = sanitizeFilename(material.originalFileName || material.title);
    const archivePath = `${folderPath}/${sanitizedFilename}`;

    archive.append(result.Body as any, { name: archivePath });
  } catch (err) {
    console.error(`Failed to add material ${material.title} to archive:`, err);
    // Continue with next file
  }
}

/**
 * Extract the storage path (object key) from a file URL.
 */
function extractStoragePath(fileUrl: string): string | null {
  if (!fileUrl) return null;

  // Our proxy endpoint: /api/files/<key>
  if (fileUrl.startsWith('/api/files/')) {
    return fileUrl.replace('/api/files/', '');
  }

  // R2 public URL: https://<custom-domain>/<key>
  if (config.r2.publicUrl && fileUrl.startsWith(config.r2.publicUrl)) {
    return fileUrl.replace(`${config.r2.publicUrl}/`, '');
  }

  // R2 dev URL: https://pub-<hash>.r2.dev/<key>
  const match = fileUrl.match(/https:\/\/pub-[^.]+\.r2\.dev\/(.+)/);
  if (match) return match[1];

  return null;
}

/**
 * Sanitize filename for ZIP archive (remove unsafe characters).
 */
function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .substring(0, 200);
}

/**
 * Generate a descriptive ZIP filename based on entity type.
 */
function generateFilename(entity: any, type: 'major' | 'semester' | 'subject'): string {
  const timestamp = new Date().toISOString().slice(0, 10);
  
  if (type === 'major') {
    return `${entity.name}-${timestamp}.zip`;
  } else if (type === 'semester') {
    return `${entity.major.name}-${entity.name}-${timestamp}.zip`;
  } else {
    return `${entity.code}-${entity.name}-${timestamp}.zip`;
  }
}
