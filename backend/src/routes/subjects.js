import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';

const r = Router();

const subjectSchema = z.object({
  name: z.string().trim().min(2, 'Please enter the subject name').max(160),
  course_code: z.string().trim().max(30).optional().or(z.literal('')),
  semester: z.coerce.number().int().min(1).max(12).optional().nullable(),
});

// GET /api/subjects
r.get('/', requireAuth, asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT s.id, s.name, s.course_code, s.semester, s.created_at,
            COUNT(DISTINCT d.id) AS document_count,
            COUNT(DISTINCT q.id) AS question_count
       FROM subjects s
       LEFT JOIN documents d ON d.subject_id = s.id
       LEFT JOIN questions q ON q.subject_id = s.id
      WHERE s.user_id = ?
      GROUP BY s.id
      ORDER BY s.name ASC`,
    [req.user.id]
  );
  res.json({ subjects: rows });
}));

// POST /api/subjects
r.post('/', requireAuth, asyncHandler(async (req, res) => {
  const { name, course_code, semester } = subjectSchema.parse(req.body);
  const [ins] = await pool.execute(
    'INSERT INTO subjects (user_id, name, course_code, semester) VALUES (?,?,?,?)',
    [req.user.id, name, course_code || null, semester ?? null]
  );
  res.status(201).json({ subject: { id: ins.insertId, name, course_code: course_code || null, semester: semester ?? null, document_count: 0, question_count: 0 } });
}));

// DELETE /api/subjects/:id
r.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const [del] = await pool.execute('DELETE FROM subjects WHERE id = ? AND user_id = ?', [Number(req.params.id), req.user.id]);
  if (!del.affectedRows) throw new HttpError(404, 'Subject not found');
  res.json({ ok: true });
}));

export default r;
