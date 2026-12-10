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

const deliverableUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ensureDir('deliverables')),
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: env.maxFileMb * 1024 * 1024, files: 1 },
});

r.get('/', requireAuth, asyncHandler(async (req, res) => {
  const { category, skill, maxBudget, status } = req.query;
  const where = ['1=1'];
  const params = [];

  if (category && category !== 'all') {
    where.push('p.category = ?');
    params.push(category);
  }
  if (status && status !== 'all') {
    where.push('p.status = ?');
    params.push(status);
  } else {
    where.push("p.status IN ('open', 'applications_received')");
  }
  if (maxBudget && Number(maxBudget) > 0) {
    where.push('p.budget <= ?');
    params.push(Number(maxBudget));
  }

  const [rows] = await pool.execute(
    `SELECT p.*, bp.business_name, bp.city, u.name AS owner_name,
            (SELECT COUNT(*) FROM project_applications pa WHERE pa.project_id=p.id) AS applicant_count
       FROM projects p
       JOIN users u ON u.id=p.business_id
       LEFT JOIN business_profiles bp ON bp.user_id=p.business_id
      WHERE ${where.join(' AND ')}
      ORDER BY p.created_at DESC`,
    params
  );

  let myApps = [];
  if (req.user.role === 'student') {
    const [apps] = await pool.execute('SELECT project_id, status FROM project_applications WHERE student_id=?', [req.user.id]);
    myApps = apps;
  }
  const appMap = new Map(myApps.map((a) => [a.project_id, a.status]));

  let projects = rows.map((row) => ({
    ...row,
    required_skills: asJson(row.required_skills_json, []),
    student_share: Number((Number(row.budget) * 0.9).toFixed(2)),
    platform_fee: Number((Number(row.budget) * 0.1).toFixed(2)),
    my_application_status: appMap.get(row.id) || null,
  }));

  if (skill && String(skill).trim()) {
    const needle = String(skill).trim().toLowerCase();
    projects = projects.filter(
      (p) =>
        p.title.toLowerCase().includes(needle) ||
        p.required_skills.some((s) => s.toLowerCase().includes(needle))
    );
  }

  res.json({ projects });
}));

r.get('/mine', requireAuth, asyncHandler(async (req, res) => {
  if (req.user.role === 'business') {
    const [rows] = await pool.execute(
      `SELECT p.*, u.name AS assigned_student_name,
              (SELECT COUNT(*) FROM project_applications pa WHERE pa.project_id=p.id) AS applicant_count
         FROM projects p
         LEFT JOIN users u ON u.id=p.assigned_student_id
        WHERE p.business_id=?
        ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    return res.json({
      projects: rows.map((row) => ({
        ...row,
        required_skills: asJson(row.required_skills_json, []),
      })),
    });
  }

  const [rows] = await pool.execute(
    `SELECT p.*, pa.status AS application_status, pa.proposal, pa.estimated_days, bp.business_name
       FROM project_applications pa
       JOIN projects p ON p.id=pa.project_id
       LEFT JOIN business_profiles bp ON bp.user_id=p.business_id
      WHERE pa.student_id=?
      ORDER BY pa.created_at DESC`,
    [req.user.id]
  );
  res.json({
    projects: rows.map((row) => ({
      ...row,
      required_skills: asJson(row.required_skills_json, []),
      student_share: Number((Number(row.budget) * 0.9).toFixed(2)),
      platform_fee: Number((Number(row.budget) * 0.1).toFixed(2)),
    })),
  });
}));

r.post('/', requireAuth, requireRole('business'), asyncHandler(async (req, res) => {
  const body = z.object({
    title: z.string().trim().min(4).max(200),
    description: z.string().trim().min(10).max(5000),
    category: z.string().trim().min(2).max(120),
    required_skills: z.array(z.string().trim().min(1)).min(1),
    required_badge: z.string().trim().max(120).optional().nullable(),
    budget: z.coerce.number().min(200).max(500000),
    deadline: z.string().min(8),
  }).parse(req.body);

  const [created] = await pool.execute(
    `INSERT INTO projects (business_id,title,description,category,required_skills_json,required_badge,budget,deadline,status,is_demo)
     VALUES (?,?,?,?,?,?,?,?,'open',FALSE)`,
    [
      req.user.id,
      body.title,
      body.description,
      body.category,
      JSON.stringify(body.required_skills),
      body.required_badge || null,
      body.budget,
      body.deadline,
    ]
  );

  res.status(201).json({ id: created.insertId, message: 'Project posted successfully.' });
}));

r.post('/:id/apply', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const projectId = Number(req.params.id);
  const [[sp]] = await pool.execute('SELECT verification_status FROM student_profiles WHERE user_id=?', [req.user.id]);
  if (!sp || sp.verification_status !== 'verified') {
    throw new HttpError(403, 'Student verification is required before applying for paid projects.');
  }

  const [[project]] = await pool.execute('SELECT * FROM projects WHERE id=?', [projectId]);
  if (!project || !['open', 'applications_received'].includes(project.status)) {
    throw new HttpError(400, 'This project is no longer accepting applications.');
  }

  if (project.required_badge) {
    const [badgeRows] = await pool.execute(
      'SELECT id FROM assessment_results WHERE user_id=? AND passed=TRUE AND badge_name=? LIMIT 1',
      [req.user.id, project.required_badge]
    );
    if (!badgeRows.length) {
      throw new HttpError(403, `This project requires the "${project.required_badge}" badge. Pass the matching skill test first.`);
    }
  }

  const body = z.object({
    proposal: z.string().trim().min(10).max(2000),
    estimated_days: z.coerce.number().int().min(1).max(120),
  }).parse(req.body);

  const [existing] = await pool.execute(
    'SELECT id FROM project_applications WHERE project_id=? AND student_id=?',
    [projectId, req.user.id]
  );
  if (existing.length) throw new HttpError(409, 'You have already applied to this project.');

  await pool.execute(
    'INSERT INTO project_applications (project_id, student_id, proposal, estimated_days) VALUES (?,?,?,?)',
    [projectId, req.user.id, body.proposal, body.estimated_days]
  );

  if (project.status === 'open') {
    await pool.execute("UPDATE projects SET status='applications_received' WHERE id=?", [projectId]);
  }

  await pool.execute(
    'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
    [
      project.business_id,
      'application',
      'New Student Application',
      `${req.user.name} applied for "${project.title}".`,
      '/projects',
    ]
  );

  res.status(201).json({ applied: true });
}));

r.get('/:id/applications', requireAuth, requireRole('business'), asyncHandler(async (req, res) => {
  const projectId = Number(req.params.id);
  const [[project]] = await pool.execute('SELECT * FROM projects WHERE id=? AND business_id=?', [projectId, req.user.id]);
  if (!project) throw new HttpError(404, 'Project not found.');

  const [apps] = await pool.execute(
    `SELECT pa.*, u.name AS student_name, u.email AS student_email, sp.college_name, sp.department, sp.year_of_study,
            (SELECT COUNT(*) FROM projects pr WHERE pr.assigned_student_id=pa.student_id AND pr.status='completed') AS completed_projects
       FROM project_applications pa
       JOIN users u ON u.id=pa.student_id
       LEFT JOIN student_profiles sp ON sp.user_id=pa.student_id
      WHERE pa.project_id=?
      ORDER BY pa.created_at DESC`,
    [projectId]
  );

  for (const app of apps) {
    const [badges] = await pool.execute(
      'SELECT DISTINCT badge_name FROM assessment_results WHERE user_id=? AND passed=TRUE AND badge_name IS NOT NULL',
      [app.student_id]
    );
    app.verified_badges = badges.map((b) => b.badge_name);
  }

  res.json({ applications: apps });
}));

r.post('/:id/applications/:appId/decide', requireAuth, requireRole('business'), asyncHandler(async (req, res) => {
  const projectId = Number(req.params.id);
  const appId = Number(req.params.appId);
  const { decision } = z.object({ decision: z.enum(['accepted', 'rejected']) }).parse(req.body);

  const [[project]] = await pool.execute('SELECT * FROM projects WHERE id=? AND business_id=?', [projectId, req.user.id]);
  if (!project) throw new HttpError(404, 'Project not found.');

  const [[app]] = await pool.execute('SELECT * FROM project_applications WHERE id=? AND project_id=?', [appId, projectId]);
  if (!app) throw new HttpError(404, 'Application not found.');

  await pool.execute('UPDATE project_applications SET status=? WHERE id=?', [decision, appId]);

  if (decision === 'accepted') {
    await pool.execute(
      "UPDATE project_applications SET status='rejected' WHERE project_id=? AND id<>? AND status='pending'",
      [projectId, appId]
    );
    await pool.execute(
      "UPDATE projects SET status='assigned', assigned_student_id=? WHERE id=?",
      [app.student_id, projectId]
    );

    const gross = Number(project.budget);
    const studentAmt = Number((gross * 0.9).toFixed(2));
    const fee = Number((gross * 0.1).toFixed(2));
    await pool.execute(
      `INSERT INTO payments (project_id, student_id, business_id, gross_amount, student_amount, platform_fee, status, is_demo, reference_code)
       VALUES (?,?,?,?,?,?,'pending',TRUE,?)`,
      [projectId, app.student_id, req.user.id, gross, studentAmt, fee, `DEMO-ESCROW-${projectId}`]
    );

    await pool.execute(
      'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
      [
        app.student_id,
        'assignment',
        'Project Assigned!',
        `You were selected for "${project.title}". Your 90% share is ₹${studentAmt}.`,
        '/my-applications',
      ]
    );
  } else {
    await pool.execute(
      'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
      [app.student_id, 'application', 'Application Update', `Your application for "${project.title}" was not selected.`, '/my-applications']
    );
  }

  res.json({ updated: true, decision });
}));

r.patch('/:id/status', requireAuth, asyncHandler(async (req, res) => {
  const projectId = Number(req.params.id);
  const { status } = z.object({ status: z.enum(['in_progress', 'cancelled']) }).parse(req.body);
  const [[project]] = await pool.execute('SELECT * FROM projects WHERE id=?', [projectId]);
  if (!project) throw new HttpError(404, 'Project not found.');

  const isOwner = project.business_id === req.user.id;
  const isAssignedStudent = project.assigned_student_id === req.user.id;
  if (!isOwner && !isAssignedStudent) throw new HttpError(403, 'Not authorized.');
  if (status === 'cancelled' && !isOwner) throw new HttpError(403, 'Only the business owner can cancel a project.');

  await pool.execute('UPDATE projects SET status=? WHERE id=?', [status, projectId]);
  res.json({ status });
}));

r.post('/:id/submit', requireAuth, requireRole('student'), deliverableUpload.single('file'), asyncHandler(async (req, res) => {
  const projectId = Number(req.params.id);
  const [[project]] = await pool.execute('SELECT * FROM projects WHERE id=? AND assigned_student_id=?', [projectId, req.user.id]);
  if (!project) throw new HttpError(404, 'Assigned project not found.');

  const { deliverable_url, notes } = z.object({
    deliverable_url: z.string().trim().max(500).optional().default(''),
    notes: z.string().trim().min(5).max(3000),
  }).parse(req.body);

  await pool.execute(
    'INSERT INTO project_submissions (project_id, student_id, deliverable_url, deliverable_file, notes) VALUES (?,?,?,?,?)',
    [projectId, req.user.id, deliverable_url || null, req.file?.filename || null, notes]
  );
  await pool.execute("UPDATE projects SET status='submitted' WHERE id=?", [projectId]);

  await pool.execute(
    'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
    [project.business_id, 'submission', 'Work Submitted for Review', `${req.user.name} submitted deliverables for "${project.title}".`, '/projects']
  );

  res.status(201).json({ submitted: true });
}));

r.post('/:id/complete', requireAuth, requireRole('business'), asyncHandler(async (req, res) => {
  const projectId = Number(req.params.id);
  const [[project]] = await pool.execute('SELECT * FROM projects WHERE id=? AND business_id=?', [projectId, req.user.id]);
  if (!project || !project.assigned_student_id) throw new HttpError(404, 'Assigned project not found.');

  const { rating, comment } = z.object({
    rating: z.coerce.number().int().min(1).max(5),
    comment: z.string().trim().min(5).max(1000),
  }).parse(req.body);

  await pool.execute("UPDATE projects SET status='completed' WHERE id=?", [projectId]);
  await pool.execute(
    `INSERT INTO reviews (project_id, reviewer_id, student_id, rating, comment)
     VALUES (?,?,?,?,?)
     ON DUPLICATE KEY UPDATE rating=VALUES(rating), comment=VALUES(comment)`,
    [projectId, req.user.id, project.assigned_student_id, rating, comment]
  );
  await pool.execute(
    "UPDATE payments SET status='completed', paid_at=NOW() WHERE project_id=? AND student_id=?",
    [projectId, project.assigned_student_id]
  );

  const studentAmt = Number((Number(project.budget) * 0.9).toFixed(2));
  await pool.execute(
    'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
    [
      project.assigned_student_id,
      'payment',
      `Project Completed & Demo Payment Released (₹${studentAmt})`,
      `Client rated your work ${rating}/5 and released your 90% demo payout.`,
      '/earnings',
    ]
  );

  res.json({ completed: true });
}));

r.get('/:id/messages', requireAuth, asyncHandler(async (req, res) => {
  const projectId = Number(req.params.id);
  const [[project]] = await pool.execute('SELECT business_id, assigned_student_id FROM projects WHERE id=?', [projectId]);
  if (!project) throw new HttpError(404, 'Project not found.');
  if (req.user.role !== 'admin' && req.user.id !== project.business_id && req.user.id !== project.assigned_student_id) {
    throw new HttpError(403, 'Only project participants can view messages.');
  }

  const [messages] = await pool.execute(
    `SELECT pm.*, u.name AS sender_name, u.role AS sender_role
       FROM project_messages pm
       JOIN users u ON u.id=pm.sender_id
      WHERE pm.project_id=?
      ORDER BY pm.created_at ASC`,
    [projectId]
  );
  res.json({ messages });
}));

r.post('/:id/messages', requireAuth, asyncHandler(async (req, res) => {
  const projectId = Number(req.params.id);
  const [[project]] = await pool.execute('SELECT business_id, assigned_student_id, title FROM projects WHERE id=?', [projectId]);
  if (!project) throw new HttpError(404, 'Project not found.');
  if (req.user.id !== project.business_id && req.user.id !== project.assigned_student_id) {
    throw new HttpError(403, 'Only project participants can send messages.');
  }
  const { message } = z.object({ message: z.string().trim().min(1).max(2000) }).parse(req.body);
  await pool.execute('INSERT INTO project_messages (project_id, sender_id, message) VALUES (?,?,?)', [projectId, req.user.id, message]);

  const recipientId = req.user.id === project.business_id ? project.assigned_student_id : project.business_id;
  if (recipientId) {
    await pool.execute(
      'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)',
      [recipientId, 'message', `New message on "${project.title}"`, message.slice(0, 140), req.user.role === 'business' ? '/my-applications' : '/projects']
    );
  }

  res.status(201).json({ sent: true });
}));

export default r;
