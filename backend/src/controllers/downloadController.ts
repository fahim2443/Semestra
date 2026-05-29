import { Request, Response } from 'express';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { getStorageBaseUrl } from '../services/storageService';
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

    const allowedRoles = ['STUDENT', 'CLASS_REP', 'ADMIN'];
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

    const allowedRoles = ['STUDENT', 'CLASS_REP', 'ADMIN'];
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

    const allowedRoles = ['STUDENT', 'CLASS_REP', 'ADMIN'];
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

  const storageUrl = getStorageBaseUrl();
  if (!storageUrl) {
    throw new AppError('Storage server not configured', 503);
  }

  try {
    if (type === 'major') {
      // major → semester → subject → materials
      for (const sem of entity.semesters || []) {
        for (const subj of sem.subjects || []) {
          const folderPath = `${entity.name}/${sem.name}/${subj.code} ${subj.name}`;
          
          for (const mat of subj.materials || []) {
            await addFileToArchive(archive, storageUrl, mat, folderPath);
          }
        }
      }
    } else if (type === 'semester') {
      // semester → subject → materials
      for (const subj of entity.subjects || []) {
        const folderPath = `${entity.major.name}/${entity.name}/${subj.code} ${subj.name}`;
        
        for (const mat of subj.materials || []) {
          await addFileToArchive(archive, storageUrl, mat, folderPath);
        }
      }
    } else if (type === 'subject') {
      // subject → materials (flat, no folders)
      for (const mat of entity.materials || []) {
        await addFileToArchive(archive, storageUrl, mat, entity.code + ' ' + entity.name);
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
 * Downloads from self-hosted storage server and adds to the archive.
 */
async function addFileToArchive(
  archive: archiver.Archiver,
  storageUrl: string,
  material: { title: string; fileUrl: string; originalFileName: string },
  folderPath: string
): Promise<void> {
  try {
    const filename = extractFilenameFromUrl(material.fileUrl);
    if (!filename) {
      console.warn(`Could not extract filename from URL: ${material.fileUrl}`);
      return;
    }

    // Fetch file from storage server
    const fileUrl = `${storageUrl}/files/${filename}`;
    const response = await fetch(fileUrl);

    if (!response.ok) {
      console.error(`Failed to fetch file for material ${material.title}`, {
        fileUrl: material.fileUrl,
        storageUrl,
        filename,
        status: response.status,
        statusText: response.statusText,
      });
      return;
    }

    const fileBuffer = Buffer.from(await response.arrayBuffer());

    const sanitizedFilename = sanitizeFilename(material.originalFileName || material.title);
    const archivePath = `${folderPath}/${sanitizedFilename}`;

    archive.append(fileBuffer, { name: archivePath });
  } catch (err) {
    console.error(`Failed to add material ${material.title} to archive:`, err);
    // Continue with next file
  }
}

/**
 * Extract filename from a URL (handles various formats).
 */
function extractFilenameFromUrl(fileUrl: string): string | null {
  if (!fileUrl) return null;

  // Self-hosted storage URL: STORAGE_URL/files/<filename>
  const storageUrl = getStorageBaseUrl();
  if (storageUrl && fileUrl.startsWith(`${storageUrl}/files/`)) {
    return fileUrl.replace(`${storageUrl}/files/`, '');
  }

  // Old proxy endpoint: /api/files/<filename>
  if (fileUrl.startsWith('/api/files/')) {
    return fileUrl.replace('/api/files/', '');
  }

  // R2 public URL: https://<custom-domain>/<key>
  if (config.r2.publicUrl && fileUrl.startsWith(config.r2.publicUrl)) {
    return fileUrl.replace(`${config.r2.publicUrl}/`, '');
  }

  // Legacy Supabase URL
  const supabaseMarker = '/storage/v1/object/public/materials/';
  const idx = fileUrl.indexOf(supabaseMarker);
  if (idx !== -1) {
    return fileUrl.substring(idx + supabaseMarker.length);
  }

  // Generic URL: extract last path segment
  try {
    const url = new URL(fileUrl);
    const pathname = url.pathname;
    const segments = pathname.split('/').filter(Boolean);
    return segments[segments.length - 1] || null;
  } catch {
    return fileUrl.split('/').pop() || null;
  }
}

/**
 * Extract candidate storage keys (object keys) from a file URL.
 */
function extractStorageKeyCandidates(fileUrl: string): string[] {
  if (!fileUrl) return [];

  const candidates = new Set<string>();

  const pushKey = (value: string | null | undefined) => {
    if (!value) return;

    let normalized = value.split('?')[0].split('#')[0].trim();
    if (!normalized) return;

    // Ignore full URLs at this stage; we only store object keys.
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(normalized)) return;

    normalized = normalized.replace(/^\/+/, '');

    // Handle accidental "api/files/<key>" forms.
    if (normalized.startsWith('api/files/')) {
      normalized = normalized.slice('api/files/'.length);
    }

    if (!normalized) return;

    try {
      normalized = decodeURIComponent(normalized);
    } catch {
      // Keep raw value if decode fails.
    }

    candidates.add(normalized);
  };

  // Our proxy endpoint: /api/files/<key>
  if (fileUrl.startsWith('/api/files/')) {
    pushKey(fileUrl.replace('/api/files/', ''));
  }

  // Absolute app URL can contain /api/files/<key>
  const proxyMarker = '/api/files/';
  const proxyIdx = fileUrl.indexOf(proxyMarker);
  if (proxyIdx !== -1) {
    pushKey(fileUrl.substring(proxyIdx + proxyMarker.length));
  }

  // R2 public URL: https://<custom-domain>/<key>
  if (config.r2.publicUrl && fileUrl.startsWith(config.r2.publicUrl)) {
    pushKey(fileUrl.replace(`${config.r2.publicUrl}/`, ''));
  }

  // R2 dev URL: https://pub-<hash>.r2.dev/<key>
  const match = fileUrl.match(/https:\/\/pub-[^.]+\.r2\.dev\/(.+)/);
  if (match) pushKey(match[1]);

  // Legacy Supabase public storage URL
  const supabaseMarker = '/storage/v1/object/public/materials/';
  const supabaseIdx = fileUrl.indexOf(supabaseMarker);
  if (supabaseIdx !== -1) {
    pushKey(fileUrl.substring(supabaseIdx + supabaseMarker.length));
  }

  // Generic absolute URL fallback: use pathname as key
  try {
    const parsed = new URL(fileUrl);
    pushKey(parsed.pathname);
  } catch {
    // Not a URL; treat as raw key.
    pushKey(fileUrl);
  }

  // Try common prefixes used across environments/deployments.
  const expanded = new Set<string>();
  for (const key of candidates) {
    expanded.add(key);
    if (!key.startsWith('materials/')) expanded.add(`materials/${key}`);
    if (!key.startsWith('uploads/')) expanded.add(`uploads/${key}`);
    if (!key.startsWith('files/')) expanded.add(`files/${key}`);
  }

  return Array.from(expanded);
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
