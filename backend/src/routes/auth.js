import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError, asyncHandler, asJson } from '../utils/httpError.js';

const r = Router();

const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpires });

async function buildUserPayload(userId) {
  const [[user]] = await pool.execute(
    'SELECT id, name, email, role, account_status, is_demo, created_at FROM users WHERE id=?',
    [userId]
  );
  if (!user) return null;

  let profile = null;
  let profileCompletion = 60;
  let verifiedBadges = [];

  if (user.role === 'student') {
    const [[sp]] = await pool.execute('SELECT * FROM student_profiles WHERE user_id=?', [userId]);
    if (sp) {
      profile = {
        ...sp,
        skills: asJson(sp.skills_json, []),
        interests: asJson(sp.interests_json, []),
      };
      const checks = [
        user.name,
        sp.college_name,
        sp.department,
        sp.year_of_study,
        sp.student_id_code,
        sp.bio,
        profile.skills.length > 0,
        sp.career_goal,
      ];
      profileCompletion = Math.round((checks.filter(Boolean).length / checks.length) * 100);
    }
    const [badgeRows] = await pool.execute(
      'SELECT DISTINCT badge_name FROM assessment_results WHERE user_id=? AND passed=TRUE AND badge_name IS NOT NULL',
      [userId]
    );
    verifiedBadges = badgeRows.map((b) => b.badge_name);
  } else if (user.role === 'business') {
    const [[bp]] = await pool.execute('SELECT * FROM business_profiles WHERE user_id=?', [userId]);
    profile = bp || null;
    profileCompletion = bp?.description ? 100 : 75;
  } else if (user.role === 'company') {
    const [[cp]] = await pool.execute('SELECT * FROM company_profiles WHERE user_id=?', [userId]);
    profile = cp || null;
    profileCompletion = cp?.description ? 100 : 75;
  } else {
    profileCompletion = 100;
  }

  return { ...user, profile, profileCompletion, verifiedBadges };
}

r.post('/register', asyncHandler(async (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(160),
    email: z.string().trim().email().max(190),
    password: z.string().min(6).max(100),
    role: z.enum(['student', 'business', 'company']),
    college_name: z.string().trim().max(200).optional(),
    department: z.string().trim().max(120).optional(),
    year_of_study: z.string().trim().max(40).optional(),
    student_id_code: z.string().trim().max(80).optional(),
    college_email: z.string().trim().max(190).optional(),
    skills: z.array(z.string()).optional(),
    interests: z.array(z.string()).optional(),
    business_name: z.string().trim().max(200).optional(),
    category: z.string().trim().max(120).optional(),
    city: z.string().trim().max(120).optional(),
    company_name: z.string().trim().max(200).optional(),
    industry: z.string().trim().max(120).optional(),
    company_size: z.string().trim().max(60).optional(),
  });

  const body = schema.parse(req.body);
  const email = body.email.toLowerCase();
  const [exists] = await pool.execute('SELECT id FROM users WHERE email=?', [email]);
  if (exists.length) throw new HttpError(409, 'An account with this email already exists.');

  const hash = await bcrypt.hash(body.password, 10);
  const [created] = await pool.execute(
    'INSERT INTO users (name, email, password_hash, role, is_demo) VALUES (?,?,?,?,FALSE)',
    [body.name, email, hash, body.role]
  );
  const userId = created.insertId;

  if (body.role === 'student') {
    const colEmail = (body.college_email || email).toLowerCase();
    const isAutoVerified = /\.(edu|edu\.in|ac\.in)$/i.test(colEmail);
    await pool.execute(
      `INSERT INTO student_profiles (user_id,college_name,department,year_of_study,student_id_code,college_email,skills_json,interests_json,verification_status,verification_note)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [
        userId,
        body.college_name || 'College Not Specified',
        body.department || 'General',
        body.year_of_study || '1st Year',
        body.student_id_code || `STU-${userId}`,
        colEmail,
        JSON.stringify(body.skills || []),
        JSON.stringify(body.interests || []),
        isAutoVerified ? 'verified' : 'pending',
        isAutoVerified ? 'Auto-verified via institutional email domain' : 'Pending admin verification',
      ]
    );
  } else if (body.role === 'business') {
    await pool.execute(
      'INSERT INTO business_profiles (user_id,business_name,category,city) VALUES (?,?,?,?)',
      [userId, body.business_name || body.name, body.category || 'Local Business', body.city || '']
    );
  } else if (body.role === 'company') {
    await pool.execute(
      'INSERT INTO company_profiles (user_id,company_name,industry,company_size) VALUES (?,?,?,?)',
      [userId, body.company_name || body.name, body.industry || 'Technology', body.company_size || '10-50']
    );
  }

  const user = await buildUserPayload(userId);
  res.status(201).json({ token: signToken(user), user });
}));

r.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
  }).parse(req.body);

  const [[row]] = await pool.execute('SELECT * FROM users WHERE email=?', [email.toLowerCase()]);
  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    throw new HttpError(401, 'Invalid email or password.');
  }
  if (row.account_status === 'suspended') {
    throw new HttpError(403, 'Your account has been suspended by an administrator.');
  }
  const user = await buildUserPayload(row.id);
  res.json({ token: signToken(user), user });
}));

r.post('/demo-login', asyncHandler(async (req, res) => {
  const { email } = z.object({ email: z.string().email() }).parse(req.body);
  const [[row]] = await pool.execute('SELECT id, account_status FROM users WHERE email=? AND is_demo=TRUE', [email.toLowerCase()]);
  if (!row) throw new HttpError(404, 'Demo account not found.');
  if (row.account_status === 'suspended') throw new HttpError(403, 'Demo account suspended.');
  const user = await buildUserPayload(row.id);
  res.json({ token: signToken(user), user });
}));

r.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await buildUserPayload(req.user.id);
  res.json({ user });
}));

r.put('/profile', requireAuth, asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (body.name && String(body.name).trim().length >= 2) {
    await pool.execute('UPDATE users SET name=? WHERE id=?', [String(body.name).trim(), req.user.id]);
  }
  if (req.user.role === 'student') {
    await pool.execute(
      `UPDATE student_profiles SET
        college_name=COALESCE(?, college_name),
        department=COALESCE(?, department),
        year_of_study=COALESCE(?, year_of_study),
        bio=COALESCE(?, bio),
        career_goal=COALESCE(?, career_goal),
        skills_json=COALESCE(?, skills_json),
        interests_json=COALESCE(?, interests_json)
       WHERE user_id=?`,
      [
        body.college_name ?? null,
        body.department ?? null,
        body.year_of_study ?? null,
        body.bio ?? null,
        body.career_goal ?? null,
        Array.isArray(body.skills) ? JSON.stringify(body.skills) : null,
        Array.isArray(body.interests) ? JSON.stringify(body.interests) : null,
        req.user.id,
      ]
    );
  } else if (req.user.role === 'business') {
    await pool.execute(
      'UPDATE business_profiles SET business_name=COALESCE(?,business_name), category=COALESCE(?,category), city=COALESCE(?,city), description=COALESCE(?,description), website=COALESCE(?,website) WHERE user_id=?',
      [body.business_name ?? null, body.category ?? null, body.city ?? null, body.description ?? null, body.website ?? null, req.user.id]
    );
  } else if (req.user.role === 'company') {
    await pool.execute(
      'UPDATE company_profiles SET company_name=COALESCE(?,company_name), industry=COALESCE(?,industry), company_size=COALESCE(?,company_size), description=COALESCE(?,description), website=COALESCE(?,website) WHERE user_id=?',
      [body.company_name ?? null, body.industry ?? null, body.company_size ?? null, body.description ?? null, body.website ?? null, req.user.id]
    );
  }
  const user = await buildUserPayload(req.user.id);
  res.json({ user });
}));

export default r;
