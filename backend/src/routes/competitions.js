import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler, asJson } from '../utils/httpError.js';

const r = Router();

r.get('/', requireAuth, asyncHandler(async (req, res) => {
  const { q, category, tech, location } = req.query;
  const [rows] = await pool.execute(
    `SELECT c.*, cp.company_name, cp.industry,
            (SELECT COUNT(*) FROM competition_applications ca WHERE ca.competition_id=c.id) AS applicant_count
       FROM competitions c
       JOIN users u ON u.id=c.company_id
       LEFT JOIN company_profiles cp ON cp.user_id=c.company_id
      ORDER BY c.deadline ASC`
  );

  let myApps = [];
  if (req.user.role === 'student') {
    const [apps] = await pool.execute('SELECT * FROM competition_applications WHERE student_id=?', [req.user.id]);
    myApps = apps;
  }
  const appMap = new Map(myApps.map((a) => [a.competition_id, a]));

  let competitions = rows.map((row) => ({
    ...row,
    technologies: asJson(row.technologies_json, []),
    my_application: appMap.get(row.id) || null,
  }));

  if (category && category !== 'all') {
    competitions = competitions.filter((c) => c.skill_category.toLowerCase() === String(category).toLowerCase());
  }
  if (location && String(location).trim()) {
    const loc = String(location).trim().toLowerCase();
    competitions = competitions.filter((c) => c.location.toLowerCase().includes(loc));
  }
  if (tech && String(tech).trim()) {
    const t = String(tech).trim().toLowerCase();
    competitions = competitions.filter((c) => c.technologies.some((x) => x.toLowerCase().includes(t)));
  }
  if (q && String(q).trim()) {
    const needle = String(q).trim().toLowerCase();
    competitions = competitions.filter(
      (c) =>
        c.title.toLowerCase().includes(needle) ||
        (c.company_name || '').toLowerCase().includes(needle) ||
        c.skill_category.toLowerCase().includes(needle) ||
        c.technologies.some((x) => x.toLowerCase().includes(needle))
    );
  }

  res.json({ competitions });
}));

r.post('/', requireAuth, requireRole('company', 'business'), asyncHandler(async (req, res) => {
  const body = z.object({
    title: z.string().trim().min(4).max(200),
    description: z.string().trim().min(10).max(3000),
    skill_category: z.string().trim().min(2).max(120),
    technologies: z.array(z.string().trim().min(1)).min(1),
    eligibility: z.string().trim().max(240).default('Verified College Students'),
    challenge_details: z.string().trim().min(10).max(4000),
    location: z.string().trim().max(120).default('Remote'),
    deadline: z.string().min(8),
  }).parse(req.body);

  const [created] = await pool.execute(
    `INSERT INTO competitions (company_id,title,description,skill_category,technologies_json,eligibility,challenge_details,location,deadline,status,is_demo)
     VALUES (?,?,?,?,?,?,?, ?,?,'open',FALSE)`,
    [
      req.user.id,
      body.title,
      body.description,
      body.skill_category,
      JSON.stringify(body.technologies),
      body.eligibility,
      body.challenge_details,
      body.location,
      body.deadline,
    ]
  );

  res.status(201).json({ id: created.insertId });
}));

r.post('/:id/apply', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const compId = Number(req.params.id);
  const [[comp]] = await pool.execute("SELECT * FROM competitions WHERE id=? AND status='open'", [compId]);
  if (!comp) throw new HttpError(404, 'Competition not found or closed.');

  const body = z.object({
    submission_url: z.string().trim().max(500).optional().default(''),
    submission_notes: z.string().trim().min(10).max(4000),
  }).parse(req.body);

  await pool.execute(
    `INSERT INTO competition_applications (competition_id, student_id, submission_url, submission_notes, status)
     VALUES (?,?,?,?,'submitted')
     ON DUPLICATE KEY UPDATE
       submission_url=VALUES(submission_url),
       submission_notes=VALUES(submission_notes),
       status='submitted'`,
    [compId, req.user.id, body.submission_url || null, body.submission_notes]
  );

  await pool.execute(
    'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
    [comp.company_id, 'competition', 'New Competition Submission', `${req.user.name} submitted an entry for "${comp.title}".`, '/competitions']
  );

  res.status(201).json({ applied: true });
}));

r.get('/:id/applications', requireAuth, requireRole('company', 'business'), asyncHandler(async (req, res) => {
  const compId = Number(req.params.id);
  const [[comp]] = await pool.execute('SELECT * FROM competitions WHERE id=? AND company_id=?', [compId, req.user.id]);
  if (!comp) throw new HttpError(404, 'Competition not found.');

  const [apps] = await pool.execute(
    `SELECT ca.*, u.name AS student_name, u.email AS student_email, sp.college_name, sp.department
       FROM competition_applications ca
       JOIN users u ON u.id=ca.student_id
       LEFT JOIN student_profiles sp ON sp.user_id=ca.student_id
      WHERE ca.competition_id=?
      ORDER BY ca.applied_at DESC`,
    [compId]
  );
  res.json({ applications: apps });
}));

r.post('/:id/applications/:appId/status', requireAuth, requireRole('company', 'business'), asyncHandler(async (req, res) => {
  const compId = Number(req.params.id);
  const appId = Number(req.params.appId);
  const { status, company_feedback } = z.object({
    status: z.enum(['shortlisted', 'interview', 'selected', 'not_selected']),
    company_feedback: z.string().trim().max(500).optional().default(''),
  }).parse(req.body);

  const [[comp]] = await pool.execute('SELECT * FROM competitions WHERE id=? AND company_id=?', [compId, req.user.id]);
  if (!comp) throw new HttpError(404, 'Competition not found.');

  const [[app]] = await pool.execute('SELECT * FROM competition_applications WHERE id=? AND competition_id=?', [appId, compId]);
  if (!app) throw new HttpError(404, 'Application not found.');

  await pool.execute(
    'UPDATE competition_applications SET status=?, company_feedback=? WHERE id=?',
    [status, company_feedback || null, appId]
  );

  await pool.execute(
    'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
    [app.student_id, 'competition', `Competition Update: ${status.toUpperCase()}`, `Your entry for "${comp.title}" is now ${status}.`, '/competitions']
  );

  res.json({ updated: true });
}));

export default r;
