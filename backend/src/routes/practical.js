import { Router } from 'express';
import { z } from 'zod';
import multer from 'multer';
import crypto from 'crypto';
import path from 'path';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { ensureDir } from '../utils/files.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler, asJson } from '../utils/httpError.js';

const r = Router();

const taskUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ensureDir('practical-tasks')),
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: env.maxFileMb * 1024 * 1024, files: 1 },
});

r.get('/', requireAuth, asyncHandler(async (req, res) => {
  const [modules] = await pool.execute('SELECT * FROM practical_modules ORDER BY category, module_order');
  const [subs] = await pool.execute('SELECT * FROM practical_submissions WHERE user_id=?', [req.user.id]);
  const subMap = new Map(subs.map((s) => [s.module_id, s]));

  res.json({
    modules: modules.map((m) => ({
      ...m,
      steps: asJson(m.steps_json, []),
      submission: subMap.get(m.id) || null,
    })),
  });
}));

r.post('/:id/submit', requireAuth, requireRole('student'), taskUpload.single('file'), asyncHandler(async (req, res) => {
  const moduleId = Number(req.params.id);
  const [[mod]] = await pool.execute('SELECT * FROM practical_modules WHERE id=?', [moduleId]);
  if (!mod) throw new HttpError(404, 'Practical module not found.');

  const body = z.object({
    submission_url: z.string().trim().max(500).optional().default(''),
    code_or_notes: z.string().trim().min(10).max(15000),
  }).parse(req.body);

  const hasUrl = /^https?:\/\//i.test(body.submission_url);
  const feedback = hasUrl
    ? 'Great work! Your live link and practical notes were recorded.'
    : 'Task submitted! Tip: Adding a live GitHub/CodePen URL makes your portfolio stronger.';

  await pool.execute(
    `INSERT INTO practical_submissions (module_id, user_id, submission_url, code_or_notes, file_name, status, feedback)
     VALUES (?,?,?,?,?,'reviewed',?)
     ON DUPLICATE KEY UPDATE
       submission_url=VALUES(submission_url),
       code_or_notes=VALUES(code_or_notes),
       file_name=COALESCE(VALUES(file_name), file_name),
       status='reviewed',
       feedback=VALUES(feedback),
       submitted_at=NOW()`,
    [moduleId, req.user.id, body.submission_url || null, body.code_or_notes, req.file?.filename || null, feedback]
  );

  res.status(201).json({ status: 'reviewed', feedback });
}));

export default r;
