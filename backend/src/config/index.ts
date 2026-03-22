import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  
  database: {
    url: process.env.DATABASE_URL!,
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  // Supabase config kept for database access only (auth moved to Firebase)
  supabase: {
    url: process.env.SUPABASE_URL || '',
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  },

  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    // Service account key is loaded from FIREBASE_SERVICE_ACCOUNT_KEY env var in firebase.ts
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

  openrouter: {
    apiKey: process.env.OPENROUTER_API_KEY || '',
  },
};
