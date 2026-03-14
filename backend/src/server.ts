import express, { Request } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { config } from './config';
import { errorHandler, notFound } from './middleware/errorHandler';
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
import bookmarkRoutes from './routes/bookmark';
import requestRoutes from './routes/request';
import commentRoutes from './routes/comment';
import reportRoutes from './routes/report';
import notificationRoutes from './routes/notification';
import adminRequestRoutes from './routes/adminRequest';
import assignmentRoutes from './routes/assignment';

const app = express();

// Respect reverse-proxy headers in production so rate limiting keys by real client IP.
app.set('trust proxy', config.trustProxy);

// ─── Global Middleware ─────────────────────────────────────────────

app.use(helmet({
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
}));

const normalizeOrigin = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
};

// Parse CORS origins (comma-separated for multiple domains)
const allowedOrigins = Array.from(
  new Set(
    config.frontendUrl
      .split(',')
      .map(normalizeOrigin)
      .filter((origin): origin is string => Boolean(origin))
  )
);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);
    const normalizedOrigin = normalizeOrigin(origin) || origin;
    if (allowedOrigins.includes(normalizedOrigin)) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const normalizeRateLimitPath = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return '/';

  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const withoutTrailingSlash = withLeadingSlash.replace(/\/+$/, '');
  return withoutTrailingSlash || '/';
};

const getRateLimitPath = (req: Request): string => {
  const rawPath = (req.originalUrl || req.url || req.path || '').split('?')[0];
  const normalized = normalizeRateLimitPath(rawPath);
  const withoutApiPrefix = normalized.replace(/^\/api(?=\/|$)/, '');
  return withoutApiPrefix || '/';
};

const firstHeaderValue = (value: string | string[] | undefined): string | null => {
  if (Array.isArray(value)) {
    return value[0]?.trim() || null;
  }
  if (typeof value === 'string') {
    const first = value.split(',')[0]?.trim();
    return first || null;
  }
  return null;
};

const resolveClientIp = (req: Request): string => {
  const ipFromHeaders =
    firstHeaderValue(req.headers['x-nf-client-connection-ip']) ||
    firstHeaderValue(req.headers['cf-connecting-ip']) ||
    firstHeaderValue(req.headers['x-real-ip']) ||
    firstHeaderValue(req.headers['x-forwarded-for']);

  return ipFromHeaders || req.ip || req.socket.remoteAddress || '127.0.0.1';
};

const shouldSkipGlobalRateLimit = (req: Request): boolean => {
  const method = String(req.method || 'GET').toUpperCase();
  const path = getRateLimitPath(req).toLowerCase();

  // Match across different proxy/mount variants.
  const urlCandidates = [req.originalUrl, req.baseUrl, req.url, req.path]
    .map((v) => String(v || '').toLowerCase());
  const combined = urlCandidates.join(' ');

  const matches = (fragment: string): boolean => path.includes(fragment) || combined.includes(fragment);

  if (matches('/health')) return true;
  if (matches('/auth/profile')) return true;
  if (matches('/auth/check-domain')) return true;

  // Public/high-frequency reads should not be throttled by the global limiter.
  if (method === 'GET' && matches('/universities')) return true;
  if (method === 'GET' && matches('/structure/hierarchy')) return true;

  return false;
};

// Rate limiting — generous for normal usage, Supabase handles actual auth throttling
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkipGlobalRateLimit,
  keyGenerator: (req) => resolveClientIp(req),
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Legacy static serving for any old locally-uploaded files
app.use('/uploads', express.static(path.resolve(config.upload.dir)));

// R2 file proxy — serves files when no public R2 URL is configured
// Use ?download=true&filename=example.pdf to force download with proper name
app.get('/api/files/:key', async (req, res) => {
  try {
    const s3 = getS3Client();
    const result = await s3.send(
      new GetObjectCommand({
        Bucket: config.r2.bucketName,
        Key: req.params.key,
      })
    );
    if (result.ContentType) res.setHeader('Content-Type', result.ContentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    // Force download when ?download=true
    if (req.query.download === 'true') {
      const filename = (req.query.filename as string) || req.params.key;
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    }

    if (result.ContentLength) res.setHeader('Content-Length', result.ContentLength);
    const stream = result.Body as any;
    stream.pipe(res);
  } catch (err: any) {
    res.status(404).json({ error: 'File not found' });
  }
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
app.use('/api/bookmarks', bookmarkRoutes);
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
