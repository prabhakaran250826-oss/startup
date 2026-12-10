import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, asJson } from '../utils/httpError.js';
import { careerAssistantReply } from '../services/ai.js';

const r = Router();

r.post('/chat', requireAuth, asyncHandler(async (req, res) => {
  const { message } = z.object({ message: z.string().trim().min(1).max(1500) }).parse(req.body);

  let studentContext = { name: req.user.name, role: req.user.role, badges: [], completedProjects: 0 };
  if (req.user.role === 'student') {
    const [[sp]] = await pool.execute('SELECT skills_json, career_goal FROM student_profiles WHERE user_id=?', [req.user.id]);
    const [badges] = await pool.execute('SELECT DISTINCT badge_name FROM assessment_results WHERE user_id=? AND passed=TRUE AND badge_name IS NOT NULL', [req.user.id]);
    const [[projCount]] = await pool.execute("SELECT COUNT(*) AS n FROM projects WHERE assigned_student_id=? AND status='completed'", [req.user.id]);
    studentContext = {
      name: req.user.name,
      skills: asJson(sp?.skills_json, []),
      career_goal: sp?.career_goal || '',
      badges: badges.map((b) => b.badge_name),
      completedProjects: projCount.n,
    };
  }

  const response = await careerAssistantReply({ message, studentContext });
  res.json(response);
}));

export default r;
