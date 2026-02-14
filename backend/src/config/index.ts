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

  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'Semestra <noreply@semestra.io>',
  },

  upload: {
    dir: process.env.UPLOAD_DIR || './uploads',
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '52428800', 10), // 50MB
  },

  scoring: {
    uploadWeight: parseFloat(process.env.SCORE_WEIGHT_UPLOAD || '10'),
    upvoteWeight: parseFloat(process.env.SCORE_WEIGHT_UPVOTE || '2'),
    downloadWeight: parseFloat(process.env.SCORE_WEIGHT_DOWNLOAD || '0.5'),
    tagCompletenessWeight: parseFloat(process.env.SCORE_WEIGHT_TAG_COMPLETENESS || '5'),
    verifiedUploaderThreshold: parseFloat(process.env.VERIFIED_UPLOADER_THRESHOLD || '50'),
  },

  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
};
