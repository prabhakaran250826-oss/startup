import 'dotenv/config';

const dbHost = process.env.DB_HOST || 'localhost';
const dbPort = Number(process.env.DB_PORT || 3306);
const useSsl =
  process.env.DB_SSL === 'true' ||
  dbPort === 4000 ||
  dbHost.includes('tidbcloud.com');

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  isVercel: Boolean(process.env.VERCEL),
  db: {
    host: dbHost,
    port: dbPort,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'skill2earn',
    ...(useSsl ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: false } } : {}),
  },
  jwtSecret: process.env.JWT_SECRET || 'dev_fallback_secret_change_in_prod',
  jwtExpires: process.env.JWT_EXPIRES_IN || '7d',
  geminiKey: process.env.GEMINI_API_KEY || '',
  aiModel: process.env.AI_MODEL || 'gemini-2.0-flash',
  maxFileMb: Number(process.env.MAX_FILE_SIZE_MB || 20),
  uploadDir: process.env.UPLOAD_DIR || (process.env.VERCEL ? '/tmp/uploads' : 'uploads'),
};
