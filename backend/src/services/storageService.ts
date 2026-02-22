import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  CreateBucketCommand,
  HeadBucketCommand,
} from '@aws-sdk/client-s3';
import { config } from '../config';

const BUCKET = config.r2.bucketName;

// S3-compatible client pointing to Cloudflare R2
const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${config.r2.accountId}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: config.r2.accessKeyId,
    secretAccessKey: config.r2.secretAccessKey,
  },
});

/**
 * Ensure the R2 bucket exists, creating it if necessary.
 * Called once on server startup.
 */
export async function ensureBucket(): Promise<void> {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: BUCKET }));
    console.log(`R2 bucket "${BUCKET}" exists`);
  } catch (err: any) {
    if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
      console.log(`Creating R2 bucket "${BUCKET}"...`);
      await s3.send(new CreateBucketCommand({ Bucket: BUCKET }));
      console.log(`R2 bucket "${BUCKET}" created`);
    } else {
      console.error('Error checking R2 bucket:', err.message);
      throw err;
    }
  }
}

/**
 * Build the public URL for a stored file.
 * Uses custom public URL if set, otherwise falls back to the R2 dev URL.
 */
function getPublicUrl(storagePath: string): string {
  if (config.r2.publicUrl) {
    return `${config.r2.publicUrl}/${storagePath}`;
  }
  // Fallback: serve through our own backend proxy endpoint
  return `/api/files/${storagePath}`;
}

/**
 * Upload a file to Cloudflare R2.
 * Returns the public URL of the uploaded file.
 */
export async function uploadToStorage(
  file: Express.Multer.File
): Promise<{ publicUrl: string; storagePath: string }> {
  const ext = path.extname(file.originalname);
  const storagePath = `${uuidv4()}${ext}`;

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: storagePath,
      Body: file.buffer,
      ContentType: file.mimetype,
    })
  );

  const publicUrl = getPublicUrl(storagePath);
  return { publicUrl, storagePath };
}

/**
 * Delete a file from Cloudflare R2.
 */
export async function deleteFromStorage(fileUrl: string): Promise<void> {
  const storagePath = extractStoragePath(fileUrl);
  if (!storagePath) return;

  try {
    await s3.send(
      new DeleteObjectCommand({
        Bucket: BUCKET,
        Key: storagePath,
      })
    );
  } catch (err: any) {
    console.error(`R2 delete failed for ${storagePath}:`, err.message);
  }
}

/**
 * Extract the storage path (object key) from a URL.
 */
function extractStoragePath(fileUrl: string): string | null {
  if (!fileUrl) return null;

  // Legacy local path
  if (fileUrl.startsWith('/uploads/')) return null;

  // Our proxy endpoint: /api/files/<key>
  if (fileUrl.startsWith('/api/files/')) {
    return fileUrl.replace('/api/files/', '');
  }

  // R2 public URL: https://<custom-domain>/<key> or https://pub-<hash>.r2.dev/<key>
  if (config.r2.publicUrl && fileUrl.startsWith(config.r2.publicUrl)) {
    return fileUrl.replace(`${config.r2.publicUrl}/`, '');
  }

  // Supabase legacy URL (from old migration)
  const supabaseMarker = '/storage/v1/object/public/materials/';
  const idx = fileUrl.indexOf(supabaseMarker);
  if (idx !== -1) {
    return fileUrl.substring(idx + supabaseMarker.length);
  }

  // Fallback: just the filename
  return fileUrl.split('/').pop() || null;
}

/**
 * Get the S3 client (for proxy endpoint or migration scripts).
 */
export function getS3Client() {
  return s3;
}

export const storageService = { uploadToStorage, deleteFromStorage, ensureBucket, getS3Client };
