import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { config } from './config';
import { errorHandler, notFound } from './middleware/errorHandler';
import { ensureBucket, getS3Client } from './services/storageService';
import { GetObjectCommand } from '@aws-sdk/client-s3';

// Fix BigInt JSON serialization globally
(BigInt.prototype as any).toJSON = function () {
  return Number(this);
};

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

const app = express();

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

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Stricter rate limit for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Too many authentication attempts.' },
});
app.use('/api/auth', authLimiter);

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

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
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

// ─── Error Handling ────────────────────────────────────────────────

app.use(notFound);
app.use(errorHandler);

// ─── Start Server ──────────────────────────────────────────────────

// ─── Initialize & Start ────────────────────────────────────────────

async function start() {
  // Auto-create R2 bucket if it doesn't exist
  try {
    await ensureBucket();
  } catch (err) {
    console.error('Warning: Could not ensure R2 bucket:', err);
  }

  app.listen(config.port, () => {
    console.log(`\n  🎓 Semestra API running on http://localhost:${config.port}`);
    console.log(`  📚 Health check: http://localhost:${config.port}/api/health\n`);
  });
}

start();

export default app;
