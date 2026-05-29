import path from 'path';
import FormData from 'form-data';
import { config } from '../config';

const STORAGE_URL = config.storage.url;
const STORAGE_SECRET = config.storage.secret;

/**
 * Ensure storage server is configured.
 * Called once on server startup.
 */
export async function ensureBucket(): Promise<void> {
  if (!STORAGE_URL) {
    console.warn('⚠️  STORAGE_URL not configured. File uploads will fail.');
    return;
  }
  if (!STORAGE_SECRET) {
    console.warn('⚠️  STORAGE_SECRET not configured. File operations may fail.');
    return;
  }
  console.log(`✅ Self-hosted storage configured: ${STORAGE_URL}`);
}

/**
 * Build the public URL for a stored file.
 * Returns direct URL to storage server.
 */
function getPublicUrl(filename: string): string {
  return `${STORAGE_URL}/files/${filename}`;
}

/**
 * Upload a file to the self-hosted storage server.
 * Returns the public URL of the uploaded file.
 */
export async function uploadToStorage(
  file: Express.Multer.File
): Promise<{ publicUrl: string; storagePath: string }> {
  if (!STORAGE_URL || !STORAGE_SECRET) {
    throw new Error('Storage server not configured. Check STORAGE_URL and STORAGE_SECRET env vars.');
  }

  const ext = path.extname(file.originalname);
  const originalName = path.basename(file.originalname, ext);
  
  // Create form data with the file
  const formData = new FormData();
  formData.append('file', file.buffer, {
    filename: file.originalname,
    contentType: file.mimetype,
  });

  // Upload to storage server
  const uploadUrl = `${STORAGE_URL}/upload`;
  const response = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'x-storage-secret': STORAGE_SECRET,
      ...formData.getHeaders(),
    },
    body: formData as any,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error');
    throw new Error(`Storage upload failed: ${response.status} ${response.statusText} - ${errorText}`);
  }

  const result = await response.json() as { filename?: string };
  
  // The storage server returns { filename: string }
  const storagePath = result.filename;
  if (!storagePath) {
    throw new Error('Storage server did not return a filename');
  }

  const publicUrl = getPublicUrl(storagePath);
  return { publicUrl, storagePath };
}

/**
 * Delete a file from the self-hosted storage server.
 */
export async function deleteFromStorage(fileUrl: string): Promise<void> {
  const filename = extractFilename(fileUrl);
  if (!filename) {
    console.warn(`Could not extract filename from URL: ${fileUrl}`);
    return;
  }

  if (!STORAGE_URL || !STORAGE_SECRET) {
    console.warn('Storage server not configured, skipping delete');
    return;
  }

  try {
    const deleteUrl = `${STORAGE_URL}/files/${filename}`;
    const response = await fetch(deleteUrl, {
      method: 'DELETE',
      headers: {
        'x-storage-secret': STORAGE_SECRET,
      },
    });

    if (!response.ok && response.status !== 404) {
      // 404 is fine - file already deleted
      const errorText = await response.text().catch(() => 'Unknown error');
      console.error(`Storage delete failed for ${filename}:`, response.status, errorText);
    }
  } catch (err: any) {
    console.error(`Storage delete error for ${filename}:`, err.message);
  }
}

/**
 * Extract the filename from a URL.
 * Handles various URL formats including legacy formats.
 */
function extractFilename(fileUrl: string): string | null {
  if (!fileUrl) return null;

  // Legacy local path
  if (fileUrl.startsWith('/uploads/')) {
    return fileUrl.replace('/uploads/', '');
  }

  // Our old proxy endpoint: /api/files/<key>
  if (fileUrl.startsWith('/api/files/')) {
    return fileUrl.replace('/api/files/', '');
  }

  // Self-hosted storage: STORAGE_URL/files/<filename>
  if (STORAGE_URL && fileUrl.startsWith(`${STORAGE_URL}/files/`)) {
    return fileUrl.replace(`${STORAGE_URL}/files/`, '');
  }

  // R2 public URL: https://<custom-domain>/<key>
  if (config.r2.publicUrl && fileUrl.startsWith(config.r2.publicUrl)) {
    return fileUrl.replace(`${config.r2.publicUrl}/`, '');
  }

  // Supabase legacy URL (from old migration)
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
    // Not a valid URL, try splitting by /
    return fileUrl.split('/').pop() || null;
  }
}

/**
 * Get storage server health/status (for proxy endpoint).
 * Now just returns the storage URL since files are served directly.
 */
export function getStorageBaseUrl(): string {
  return STORAGE_URL;
}

export const storageService = { uploadToStorage, deleteFromStorage, ensureBucket, getStorageBaseUrl };
