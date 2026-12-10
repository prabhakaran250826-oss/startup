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

const projectUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ensureDir('skill-projects')),
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: env.maxFileMb * 1024 * 1024, files: 1 },
});

const CRITERIA_BY_CATEGORY = {
  'Web Development': ['Responsive Navbar & Mobile Layout', 'Profile, Skills & Projects Sections', 'Working Contact Form Validation', 'Clean Semantic HTML/CSS/JS'],
  'Python Programming': ['Clean Modular Functions', 'Accurate CSV/Data Processing', 'Error Handling & Edge Cases', 'Readable Output Summary'],
  'Graphic Design': ['Visual Hierarchy & Typography', 'Color Contrast & Brand Consistency', 'Print/Web Export Quality', 'Original Composition'],
  'Digital Marketing': ['Clear Target Audience', 'Compelling Hooks & CTAs', 'Consistent Content Calendar', 'Measurable KPIs'],
};

r.get('/', requireAuth, asyncHandler(async (req, res) => {
  const [assessments] = await pool.execute('SELECT * FROM skill_assessments ORDER BY id ASC');
  const [results] = await pool.execute('SELECT * FROM assessment_results WHERE user_id=? ORDER BY taken_at DESC', [req.user.id]);
  const [projSubs] = await pool.execute('SELECT * FROM project_assessment_submissions WHERE user_id=? ORDER BY submitted_at DESC', [req.user.id]);

  const formatted = assessments.map((a) => {
    const attempts = results.filter((resRow) => resRow.assessment_id === a.id);
    const passed = attempts.some((att) => Boolean(att.passed));
    const bestScore = attempts.length ? Math.max(...attempts.map((att) => att.score)) : null;
    const latestProjectSub = projSubs.find((s) => s.assessment_id === a.id) || null;
    return {
      id: a.id,
      course_id: a.course_id,
      title: a.title,
      skill_name: a.skill_name,
      category: a.category,
      difficulty: a.difficulty,
      pass_score: a.pass_score,
      duration_minutes: a.duration_minutes,
      practical_prompt: a.practical_prompt,
      badge_name: a.badge_name,
      criteria: CRITERIA_BY_CATEGORY[a.category] || ['Requirement Completion', 'Functional Correctness', 'Code/Design Quality', 'Usability'],
      questions: asJson(a.questions_json, []).map(({ q, options }) => ({ q, options })),
      passed,
      best_score: bestScore,
      latest_project_submission: latestProjectSub,
    };
  });

  res.json({ assessments: formatted, history: results, projectSubmissions: projSubs });
}));

r.post('/:id/submit-project', requireAuth, requireRole('student'), projectUpload.single('file'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[assess]] = await pool.execute('SELECT * FROM skill_assessments WHERE id=?', [id]);
  if (!assess) throw new HttpError(404, 'Skill assessment not found.');

  const body = z.object({
    github_url: z.string().trim().max(500).optional().default(''),
    live_url: z.string().trim().max(500).optional().default(''),
    explanation: z.string().trim().min(20).max(5000),
  }).parse(req.body);

  if (!body.github_url && !body.live_url && !req.file) {
    throw new HttpError(400, 'Please provide a GitHub URL, Live URL, or upload a project ZIP/file.');
  }

  let autoScore = 30;
  if (/^https?:\/\//i.test(body.github_url)) autoScore += 25;
  if (/^https?:\/\//i.test(body.live_url)) autoScore += 25;
  if (req.file) autoScore += 15;
  if (body.explanation.length >= 60) autoScore += 5;
  autoScore = Math.min(100, autoScore);

  const [created] = await pool.execute(
    `INSERT INTO project_assessment_submissions (assessment_id, user_id, github_url, live_url, zip_file, explanation, auto_score, evaluation_status)
     VALUES (?,?,?,?,?,?,?,'pending_review')`,
    [id, req.user.id, body.github_url || null, body.live_url || null, req.file?.filename || null, body.explanation, autoScore]
  );

  await pool.execute(
    'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
    [req.user.id, 'assessment', 'Project Assessment Submitted', `Your project for "${assess.title}" is queued for reviewer verification.`, '/tests']
  );

  res.status(201).json({
    id: created.insertId,
    auto_score: autoScore,
    evaluation_status: 'pending_review',
    message: 'Project submitted! An admin reviewer will verify your implementation before issuing the badge.',
  });
}));

r.post('/:id/submit', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[assess]] = await pool.execute('SELECT * FROM skill_assessments WHERE id=?', [id]);
  if (!assess) throw new HttpError(404, 'Skill assessment not found.');

  const body = z.object({
    answers: z.array(z.number().int().min(0)).min(1),
    practical_submission: z.string().trim().max(5000).optional().default(''),
  }).parse(req.body);

  const questions = asJson(assess.questions_json, []);
  let correct = 0;
  questions.forEach((q, idx) => {
    if (body.answers[idx] === q.answer) correct += 1;
  });

  const total = questions.length || 1;
  const score = Math.round((correct / total) * 100);
  const passed = score >= assess.pass_score;
  const awardedBadge = passed ? assess.badge_name : null;

  await pool.execute(
    `INSERT INTO assessment_results (user_id, assessment_id, score, correct_count, total_questions, passed, answers_json, practical_submission, badge_name)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [req.user.id, id, score, correct, total, passed, JSON.stringify(body.answers), body.practical_submission, awardedBadge]
  );

  res.status(201).json({ score, correct_count: correct, total_questions: total, passed, badge_name: awardedBadge, pass_score: assess.pass_score });
}));

export default r;
