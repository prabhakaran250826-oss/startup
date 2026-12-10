import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import courseRoutes from './routes/courses.js';
import practicalRoutes from './routes/practical.js';
import assessmentRoutes from './routes/assessments.js';
import projectRoutes from './routes/projects.js';
import paymentRoutes from './routes/payments.js';
import portfolioRoutes from './routes/portfolio.js';
import internshipRoutes from './routes/internships.js';
import competitionRoutes from './routes/competitions.js';
import aiRoutes from './routes/ai.js';
import notificationRoutes from './routes/notifications.js';
import adminRoutes from './routes/admin.js';
import { errorHandler, notFound } from './middleware/error.js';

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: env.clientUrl === '*' ? true : env.clientUrl, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 300 }));

app.get('/api/health', (_req, res) => res.json({ ok: true, platform: 'LEARN TO EARN' }));
app.use('/api', (req, res, next) => {
  if (env.isVercel && (!process.env.DB_HOST || process.env.DB_HOST === 'localhost')) {
    return res.status(503).json({
      error: 'Database is not configured for Vercel hosting. Add cloud MySQL env vars (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL=true, JWT_SECRET) in Vercel Project Settings.',
    });
  }
  next();
});
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/practical', practicalRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/portfolio', portfolioRoutes);
app.use('/api/internships', internshipRoutes);
app.use('/api/competitions', competitionRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);
export default app;
