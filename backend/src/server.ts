import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { config } from './config';
import { errorHandler, notFound } from './middleware/errorHandler';
import { requestTimeout } from './middleware/requestTimeout';
import { ensureBucket, getS3Client } from './services/storageService';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import prisma from './config/database';

// Fix BigInt JSON serialization globally
(BigInt.prototype as any).toJSON = function () {
  return Number(this);
};

// ─── Process-level error handlers (prevent crash loops) ────────────
process.on('uncaughtException', (err) => {
  console.error('⚠️  Uncaught Exception:', err);
  // Don't exit – keep serving. The error handler middleware will catch route errors.
});

process.on('unhandledRejection', (reason) => {
  console.error('⚠️  Unhandled Rejection:', reason);
  // Don't exit – keep serving.
});

// Routes
import authRoutes from './routes/auth';
import universityRoutes from './routes/university';
import structureRoutes from './routes/structure';
import materialRoutes from './routes/material';
import searchRoutes from './routes/search';
import leaderboardRoutes from './routes/leaderboard';
import adminRoutes from './routes/admin';
// Bookmark feature removed - was causing auth cascade failures
// import bookmarkRoutes from './routes/bookmark';
import requestRoutes from './routes/request';
import commentRoutes from './routes/comment';
import reportRoutes from './routes/report';
import notificationRoutes from './routes/notification';
import adminRequestRoutes from './routes/adminRequest';
import assignmentRoutes from './routes/assignment';

const app = express();

// Respect proxy headers from Netlify/Cloudflare so req.ip and rate-limit keys
// can resolve the real client IP instead of a shared edge/proxy address.
app.set('trust proxy', true);

// ─── Global Middleware ─────────────────────────────────────────────

app.use(helmet({
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
}));
// Parse CORS origins (comma-separated for multiple domains)
const allowedOrigins = config.frontendUrl.split(',').map(s => s.trim()).filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const getHeaderValue = (value: string | string[] | undefined): string | null => {
  if (!value) return null;
  const raw = Array.isArray(value) ? value[0] : value;
  const first = raw.split(',')[0]?.trim();
  return first || null;
};

const normalizeIp = (ip: string | null | undefined): string | null => {
  if (!ip) return null;
  const cleaned = ip.replace(/^::ffff:/, '').trim();
  return cleaned || null;
};

const getClientIp = (req: express.Request): string => {
  const headerIp =
    getHeaderValue(req.headers['x-nf-client-connection-ip']) ||
    getHeaderValue(req.headers['cf-connecting-ip']) ||
    getHeaderValue(req.headers['x-real-ip']) ||
    getHeaderValue(req.headers['x-forwarded-for']);

  return normalizeIp(headerIp) || normalizeIp(req.ip) || normalizeIp(req.socket.remoteAddress) || 'unknown';
};

const getRateLimitBucket = (req: express.Request): string => {
  const pathOnly = (req.originalUrl || req.path || '').split('?')[0] || '';
  const withoutApiPrefix = pathOnly.startsWith('/api/') ? pathOnly.slice(4) : pathOnly;
  const firstSegment = withoutApiPrefix.split('/').filter(Boolean)[0] || 'root';
  return firstSegment.toLowerCase();
};

// Rate limiting — proxy-safe and segmented by API area to avoid unrelated traffic
// starving login/profile calls for the same user/IP bucket.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX || '600', 10),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${getRateLimitBucket(req)}:${getClientIp(req)}`,
  skip: (req) => req.path === '/health',
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// 10-second request timeout to prevent hanging DB calls from exhausting the pool
app.use('/api/', requestTimeout(10_000));

// Legacy static serving for any old locally-uploaded files
app.use('/uploads', express.static(path.resolve(config.upload.dir)));

// R2 file proxy — serves files when no public R2 URL is configured
// Use ?download=true&filename=example.pdf to force download with proper name
app.get('/api/files/:key', async (req, res) => {
  const rawKey = req.params.key || '';
  const tryDecode = (value: string): string => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };

  const baseKeys = Array.from(
    new Set(
      [
        rawKey,
        tryDecode(rawKey),
        rawKey.replace(/\+/g, ' '),
        tryDecode(rawKey.replace(/\+/g, ' ')),
      ]
        .map((k) => k.trim())
        .filter(Boolean)
        .map((k) => k.replace(/^\/+/, ''))
    )
  );

  // Older deployments or manual uploads sometimes keep objects under a prefix.
  const keyCandidates = Array.from(
    new Set(
      baseKeys.flatMap((k) => [k, `materials/${k}`, `uploads/${k}`, `files/${k}`])
    )
  );

  const isNotFound = (err: any): boolean => {
    const name = err?.name || err?.Code || err?.code;
    const status = err?.$metadata?.httpStatusCode;
    return status === 404 || name === 'NotFound' || name === 'NoSuchKey';
  };

  const isAccessOrConfigError = (err: any): boolean => {
    const name = err?.name || err?.Code || err?.code;
    const status = err?.$metadata?.httpStatusCode;
    return (
      status === 401 ||
      status === 403 ||
      name === 'AccessDenied' ||
      name === 'InvalidAccessKeyId' ||
      name === 'SignatureDoesNotMatch' ||
      name === 'AuthorizationHeaderMalformed' ||
      name === 'NoSuchBucket'
    );
  };

  const s3 = getS3Client();
  let result: any = null;
  let resolvedKey: string | null = null;
  let lastError: any = null;

  for (const candidate of keyCandidates) {
    try {
      result = await s3.send(
        new GetObjectCommand({
          Bucket: config.r2.bucketName,
          Key: candidate,
        })
      );
      resolvedKey = candidate;
      break;
    } catch (err: any) {
      lastError = err;
      if (isNotFound(err)) {
        continue;
      }
      break;
    }
  }

  if (!result || !resolvedKey) {
    const errorContext = {
      requestedKey: rawKey,
      bucket: config.r2.bucketName,
      candidatesTried: keyCandidates,
      errorName: lastError?.name || lastError?.Code || lastError?.code,
      errorStatus: lastError?.$metadata?.httpStatusCode,
      errorMessage: lastError?.message,
    };

    if (lastError && isAccessOrConfigError(lastError)) {
      console.error('R2 access/config error while fetching file', errorContext);
      res.status(503).json({ error: 'Storage temporarily unavailable' });
      return;
    }

    console.warn('R2 object not found', errorContext);
    res.status(404).json({ error: 'File not found' });
    return;
  }

  if (result.ContentType) res.setHeader('Content-Type', result.ContentType);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

  // Force download when ?download=true
  if (req.query.download === 'true') {
    const filename = (req.query.filename as string) || rawKey;
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
  }

  if (result.ContentLength) res.setHeader('Content-Length', result.ContentLength);
  const stream = result.Body as any;
  stream.pipe(res);
});

// ─── API Routes ────────────────────────────────────────────────────

app.get('/api/health', async (_req, res) => {
  let dbOk = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch {
    // DB unreachable – reconnect for next request
    try { await prisma.$disconnect(); } catch {}
    try { await prisma.$connect(); } catch {}
  }
  res.json({ status: dbOk ? 'ok' : 'degraded', db: dbOk, timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/universities', universityRoutes);
app.use('/api/structure', structureRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/admin', adminRoutes);
// Bookmark feature removed - returns 410 Gone to stop client retries
app.use('/api/bookmarks', (_req, res) => {
  res.status(410).json({ error: 'Bookmark feature has been removed', code: 'FEATURE_REMOVED' });
});
app.use('/api/requests', requestRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin-requests', adminRequestRoutes);
app.use('/api/assignment', assignmentRoutes);

// ─── Error Handling ────────────────────────────────────────────────

app.use(notFound);
app.use(errorHandler);

// ─── Start Server ──────────────────────────────────────────────────

// ─── Initialize & Start ────────────────────────────────────────────

async function start() {
  // Warm up the Prisma connection pool early
  try {
    await prisma.$connect();
    console.log('  ✅ Database connected');
  } catch (err) {
    console.error('Warning: Initial DB connection failed (will retry on first query):', err);
  }

  // Auto-create R2 bucket if it doesn't exist
  try {
    await ensureBucket();
  } catch (err) {
    console.error('Warning: Could not ensure R2 bucket:', err);
  }

  const server = app.listen(config.port, () => {
    console.log(`\n  🎓 Semestra API running on http://localhost:${config.port}`);
    console.log(`  📚 Health check: http://localhost:${config.port}/api/health\n`);
  });

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received – shutting down gracefully…`);
    server.close(() => {
      prisma.$disconnect().then(() => process.exit(0));
    });
    // Force exit after 10s
    setTimeout(() => process.exit(1), 10_000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start();

export default app;
