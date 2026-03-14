import dotenv from 'dotenv';
dotenv.config();

const parseTrustProxy = (raw: string | undefined): boolean | number | string => {
  if (!raw || !raw.trim()) {
    return process.env.NODE_ENV === 'production';
  }

  const value = raw.trim();
  const lowered = value.toLowerCase();

  if (lowered === 'true') return true;
  if (lowered === 'false') return false;

  const asNumber = Number(value);
  if (!Number.isNaN(asNumber)) return asNumber;

  return value;
};

export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  
  database: {
    url: process.env.DATABASE_URL!,
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  supabase: {
    url: process.env.SUPABASE_URL || '',
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  },

  upload: {
    dir: process.env.UPLOAD_DIR || './uploads',
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '52428800', 10), // 50MB
  },

  r2: {
    accountId: process.env.R2_ACCOUNT_ID || '',
    accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
    bucketName: process.env.R2_BUCKET_NAME || 'semestra-materials',
    publicUrl: process.env.R2_PUBLIC_URL || '', // Set after enabling public access
  },

  scoring: {
    uploadWeight: parseFloat(process.env.SCORE_WEIGHT_UPLOAD || '10'),
    upvoteWeight: parseFloat(process.env.SCORE_WEIGHT_UPVOTE || '2'),
    downloadWeight: parseFloat(process.env.SCORE_WEIGHT_DOWNLOAD || '0.5'),
    tagCompletenessWeight: parseFloat(process.env.SCORE_WEIGHT_TAG_COMPLETENESS || '5'),
    fulfillmentWeight: parseFloat(process.env.SCORE_WEIGHT_FULFILLMENT || '15'),
  },

  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',

  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX || '600', 10),
  },

  openrouter: {
    apiKey: process.env.OPENROUTER_API_KEY || '',
  },
};
