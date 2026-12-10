import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';

const r = Router();
r.use(requireAuth, requireRole('admin'));

r.get('/overview', asyncHandler(async (_req, res) => {
  const [[userCounts]] = await pool.execute(`
    SELECT COUNT(*) AS total_users, SUM(role='student') AS students, SUM(role='business') AS businesses, SUM(role='company') AS companies FROM users
  `);
  const [[verifyCounts]] = await pool.execute(`
    SELECT SUM(verification_status='verified') AS verified_students, SUM(verification_status='pending') AS pending_students FROM student_profiles
  `);
  const [[projectCounts]] = await pool.execute(`
    SELECT COUNT(*) AS total_projects, SUM(status='completed') AS completed_projects, SUM(status='open') AS open_projects FROM projects
  `);
  const [[internCounts]] = await pool.execute('SELECT COUNT(*) AS total_internships FROM internships');
  const [[compCounts]] = await pool.execute('SELECT COUNT(*) AS total_competitions FROM competitions');
  const [[paymentTotals]] = await pool.execute(`
    SELECT COALESCE(SUM(gross_amount), 0) AS total_volume, COALESCE(SUM(student_amount), 0) AS student_payouts, COALESCE(SUM(platform_fee), 0) AS platform_revenue
    FROM payments WHERE status='completed'
  `);

  const [students] = await pool.execute(`
    SELECT u.id, u.name, u.email, u.account_status, sp.college_name, sp.department, sp.year_of_study, sp.student_id_code, sp.college_email, sp.verification_status
      FROM users u JOIN student_profiles sp ON sp.user_id=u.id
     WHERE u.role='student' ORDER BY sp.verification_status='pending' DESC, u.created_at DESC
  `);

  const [partners] = await pool.execute(`
    SELECT u.id, u.name, u.email, u.role, u.account_status,
           COALESCE(bp.business_name, cp.company_name) AS org_name,
           COALESCE(bp.category, cp.industry) AS org_type
      FROM users u
      LEFT JOIN business_profiles bp ON bp.user_id=u.id
      LEFT JOIN company_profiles cp ON cp.user_id=u.id
     WHERE u.role IN ('business', 'company') ORDER BY u.created_at DESC
  `);

  const [projects] = await pool.execute(`
    SELECT p.id, p.title, p.category, p.budget, p.status, bp.business_name
      FROM projects p LEFT JOIN business_profiles bp ON bp.user_id=p.business_id ORDER BY p.created_at DESC
  `);

  const [payments] = await pool.execute(`
    SELECT pay.*, pr.title AS project_title, su.name AS student_name
      FROM payments pay JOIN projects pr ON pr.id=pay.project_id JOIN users su ON su.id=pay.student_id ORDER BY pay.created_at DESC
  `);

  const [projectAssessments] = await pool.execute(`
    SELECT pas.*, sa.title AS assessment_title, sa.badge_name, u.name AS student_name
      FROM project_assessment_submissions pas
      JOIN skill_assessments sa ON sa.id=pas.assessment_id
      JOIN users u ON u.id=pas.user_id
     ORDER BY pas.evaluation_status='pending_review' DESC, pas.submitted_at DESC
  `);

  const [reports] = await pool.execute(`
    SELECT cr.*, u.name AS reporter_name FROM content_reports cr JOIN users u ON u.id=cr.reporter_id ORDER BY cr.created_at DESC
  `);

  res.json({
    stats: { ...userCounts, ...verifyCounts, ...projectCounts, ...internCounts, ...compCounts, ...paymentTotals },
    students,
    partners,
    projects,
    payments,
    projectAssessments,
    reports,
  });
}));

r.post('/assessments/:subId/review', asyncHandler(async (req, res) => {
  const subId = Number(req.params.subId);
  const { status, score, feedback } = z.object({
    status: z.enum(['passed', 'needs_revision']),
    score: z.coerce.number().int().min(0).max(100),
    feedback: z.string().trim().min(3).max(1000),
  }).parse(req.body);

  const [[sub]] = await pool.execute(
    `SELECT pas.*, sa.badge_name, sa.title AS assessment_title
       FROM project_assessment_submissions pas
       JOIN skill_assessments sa ON sa.id=pas.assessment_id
      WHERE pas.id=?`,
    [subId]
  );
  if (!sub) throw new HttpError(404, 'Assessment submission not found.');

  const badge = status === 'passed' ? sub.badge_name : null;
  await pool.execute(
    'UPDATE project_assessment_submissions SET evaluation_status=?, final_score=?, reviewer_feedback=?, badge_awarded=? WHERE id=?',
    [status, score, feedback, badge, subId]
  );

  if (status === 'passed') {
    await pool.execute(
      `INSERT INTO assessment_results (user_id, assessment_id, score, correct_count, total_questions, passed, answers_json, practical_submission, badge_name)
       VALUES (?,?,?,?,TRUE,'[]',?,?)`,
      [sub.user_id, sub.assessment_id, score, 1, 1, sub.github_url || sub.live_url || sub.explanation, sub.badge_name]
    );
  }

  await pool.execute(
    'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
    [
      sub.user_id,
      'badge',
      status === 'passed' ? `Badge Verified: ${sub.badge_name}!` : 'Skill Assessment Needs Revision',
      status === 'passed' ? `You scored ${score}% on "${sub.assessment_title}".` : feedback,
      '/tests',
    ]
  );

  res.json({ updated: true, status });
}));

r.post('/students/:id/verify', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { status, note } = z.object({
    status: z.enum(['verified', 'rejected']),
    note: z.string().trim().max(255).optional().default(''),
  }).parse(req.body);

  const [resUpdate] = await pool.execute(
    'UPDATE student_profiles SET verification_status=?, verification_note=? WHERE user_id=?',
    [status, note || (status === 'verified' ? 'Verified by Admin' : 'Verification rejected'), id]
  );
  if (!resUpdate.affectedRows) throw new HttpError(404, 'Student profile not found.');

  await pool.execute(
    'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
    [id, 'verification', status === 'verified' ? 'Student Account Verified!' : 'Verification Rejected', note || 'Check your student profile.', '/projects']
  );

  res.json({ updated: true, status });
}));

r.post('/users/:id/status', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) throw new HttpError(400, 'You cannot suspend your own admin account.');
  const { account_status } = z.object({ account_status: z.enum(['active', 'suspended']) }).parse(req.body);
  await pool.execute('UPDATE users SET account_status=? WHERE id=?', [account_status, id]);
  res.json({ updated: true, account_status });
}));

r.post('/courses', asyncHandler(async (req, res) => {
  const body = z.object({
    title: z.string().trim().min(3).max(200),
    category: z.string().trim().min(2).max(120),
    description: z.string().trim().min(10).max(2000),
    difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
    duration_hours: z.coerce.number().min(0.5).max(100).default(4),
  }).parse(req.body);

  const [created] = await pool.execute(
    'INSERT INTO courses (title, category, description, difficulty, duration_hours) VALUES (?,?,?,?,?)',
    [body.title, body.category, body.description, body.difficulty, body.duration_hours]
  );
  await pool.execute(
    'INSERT INTO lessons (course_id, title, content, duration_minutes, order_index) VALUES (?,?,?,?,1)',
    [created.insertId, 'Module 1: Core Concepts', body.description, 30]
  );
  res.status(201).json({ id: created.insertId });
}));

export default r;
