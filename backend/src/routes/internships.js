import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler, asJson } from '../utils/httpError.js';

const r = Router();

r.get('/', requireAuth, asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT i.*, cp.company_name, cp.industry,
            (SELECT COUNT(*) FROM internship_applications ia WHERE ia.internship_id=i.id) AS applicant_count
       FROM internships i
       JOIN users u ON u.id=i.company_id
       LEFT JOIN company_profiles cp ON cp.user_id=i.company_id
      ORDER BY i.created_at DESC`
  );

  let myApps = [];
  if (req.user.role === 'student') {
    const [apps] = await pool.execute(
      'SELECT internship_id, status, interview_note FROM internship_applications WHERE student_id=?',
      [req.user.id]
    );
    myApps = apps;
  }
  const appMap = new Map(myApps.map((a) => [a.internship_id, a]));

  res.json({
    internships: rows.map((row) => ({
      ...row,
      required_skills: asJson(row.required_skills_json, []),
      my_application: appMap.get(row.id) || null,
    })),
  });
}));

r.post('/', requireAuth, requireRole('company', 'business'), asyncHandler(async (req, res) => {
  const body = z.object({
    title: z.string().trim().min(4).max(200),
    role_description: z.string().trim().min(10).max(5000),
    required_skills: z.array(z.string().trim().min(1)).min(1),
    duration_months: z.coerce.number().int().min(1).max(12),
    stipend_monthly: z.coerce.number().min(1000).max(200000),
    selection_method: z.enum(['portfolio', 'skill_challenge']),
    challenge_prompt: z.string().trim().max(2000).optional().nullable(),
    location: z.string().trim().max(120).default('Remote / Hybrid'),
  }).parse(req.body);

  const [created] = await pool.execute(
    `INSERT INTO internships (company_id,title,role_description,required_skills_json,duration_months,stipend_monthly,selection_method,challenge_prompt,location,status,is_demo)
     VALUES (?,?,?,?,?,?,?,?,?,'open',FALSE)`,
    [
      req.user.id,
      body.title,
      body.role_description,
      JSON.stringify(body.required_skills),
      body.duration_months,
      body.stipend_monthly,
      body.selection_method,
      body.challenge_prompt || null,
      body.location,
    ]
  );

  res.status(201).json({ id: created.insertId });
}));

r.post('/:id/apply', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const internshipId = Number(req.params.id);
  const [[intern]] = await pool.execute('SELECT * FROM internships WHERE id=? AND status=\'open\'', [internshipId]);
  if (!intern) throw new HttpError(404, 'Internship not found or closed.');

  const body = z.object({
    cover_note: z.string().trim().min(10).max(2000),
    challenge_submission: z.string().trim().max(5000).optional().nullable(),
  }).parse(req.body);

  if (intern.selection_method === 'skill_challenge' && !body.challenge_submission) {
    throw new HttpError(400, 'Please include your solution to the skill challenge.');
  }

  const [exists] = await pool.execute(
    'SELECT id FROM internship_applications WHERE internship_id=? AND student_id=?',
    [internshipId, req.user.id]
  );
  if (exists.length) throw new HttpError(409, 'You have already applied to this internship.');

  await pool.execute(
    'INSERT INTO internship_applications (internship_id, student_id, cover_note, challenge_submission) VALUES (?,?,?,?)',
    [internshipId, req.user.id, body.cover_note, body.challenge_submission || null]
  );

  await pool.execute(
    'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
    [intern.company_id, 'internship', 'New Internship Applicant', `${req.user.name} applied for "${intern.title}".`, '/internships']
  );

  res.status(201).json({ applied: true });
}));

r.get('/:id/applicants', requireAuth, requireRole('company', 'business'), asyncHandler(async (req, res) => {
  const internshipId = Number(req.params.id);
  const [[intern]] = await pool.execute('SELECT * FROM internships WHERE id=? AND company_id=?', [internshipId, req.user.id]);
  if (!intern) throw new HttpError(404, 'Internship not found.');

  const [apps] = await pool.execute(
    `SELECT ia.*, u.name AS student_name, u.email AS student_email, sp.college_name, sp.department, sp.year_of_study,
            (SELECT COUNT(*) FROM projects pr WHERE pr.assigned_student_id=ia.student_id AND pr.status='completed') AS completed_projects
       FROM internship_applications ia
       JOIN users u ON u.id=ia.student_id
       LEFT JOIN student_profiles sp ON sp.user_id=ia.student_id
      WHERE ia.internship_id=?
      ORDER BY ia.created_at DESC`,
    [internshipId]
  );

  for (const app of apps) {
    const [badges] = await pool.execute(
      'SELECT DISTINCT badge_name FROM assessment_results WHERE user_id=? AND passed=TRUE AND badge_name IS NOT NULL',
      [app.student_id]
    );
    app.verified_badges = badges.map((b) => b.badge_name);
  }

  res.json({ applicants: apps });
}));

r.post('/:id/applicants/:appId/status', requireAuth, requireRole('company', 'business'), asyncHandler(async (req, res) => {
  const internshipId = Number(req.params.id);
  const appId = Number(req.params.appId);
  const { status, interview_note } = z.object({
    status: z.enum(['shortlisted', 'interview', 'selected', 'rejected']),
    interview_note: z.string().trim().max(255).optional().nullable(),
  }).parse(req.body);

  const [[intern]] = await pool.execute('SELECT * FROM internships WHERE id=? AND company_id=?', [internshipId, req.user.id]);
  if (!intern) throw new HttpError(404, 'Internship not found.');

  const [[app]] = await pool.execute('SELECT * FROM internship_applications WHERE id=? AND internship_id=?', [appId, internshipId]);
  if (!app) throw new HttpError(404, 'Application not found.');

  await pool.execute(
    'UPDATE internship_applications SET status=?, interview_note=? WHERE id=?',
    [status, interview_note || null, appId]
  );

  await pool.execute(
    'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
    [
      app.student_id,
      'internship',
      `Internship Update: ${status.toUpperCase()}`,
      `Your application for "${intern.title}" is now ${status}.${interview_note ? ` Note: ${interview_note}` : ''}`,
      '/internships',
    ]
  );

  res.json({ updated: true, status });
}));

export default r;
