import { Router } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import { z } from 'zod';
import { pool, withTransaction } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError, asyncHandler, asJson } from '../utils/httpError.js';
import { ensureDir, keyToPath, removeFile } from '../utils/files.js';

const r = Router();
const GRACE_SECONDS = 30; // small allowance so a last autosave is not lost

// ---------- helpers ----------
async function loadExam(userId, id) {
  const [rows] = await pool.execute(
    `SELECT e.*, CASE WHEN e.status = 'in_progress' AND e.duration_minutes IS NOT NULL AND e.started_at IS NOT NULL
        THEN TIMESTAMPDIFF(SECOND, NOW(), DATE_ADD(e.started_at, INTERVAL e.duration_minutes MINUTE)) ELSE NULL END AS seconds_left
       FROM exams e WHERE e.id = ? AND e.user_id = ?`, [id, userId]);
  if (!rows[0]) throw new HttpError(404, 'Exam not found');
  const exam = rows[0];
  // time is up: close the exam automatically
  if (exam.status === 'in_progress' && exam.seconds_left !== null && exam.seconds_left < -GRACE_SECONDS) {
    await submitExam(exam.id);
    exam.status = 'submitted'; exam.seconds_left = null;
  }
  return exam;
}

async function submitExam(examId) {
  await withTransaction(async (conn) => {
    await conn.execute("UPDATE exams SET status='submitted', submitted_at=NOW() WHERE id=? AND status='in_progress'", [examId]);
    await conn.execute('UPDATE answers SET submitted_at=NOW() WHERE exam_id=? AND submitted_at IS NULL', [examId]);
  });
}

function requireOpen(exam) {
  if (exam.status !== 'in_progress') throw new HttpError(409, exam.status === 'draft' ? 'Please start the exam first.' : 'This exam has already been submitted.');
}

async function questionInExam(examId, questionId) {
  const [rows] = await pool.execute('SELECT question_id FROM exam_questions WHERE exam_id=? AND question_id=?', [examId, questionId]);
  if (!rows[0]) throw new HttpError(404, 'That question is not part of this exam.');
}

async function getOrCreateAnswer(userId, examId, questionId) {
  await pool.execute('INSERT IGNORE INTO answers (user_id, exam_id, question_id) VALUES (?,?,?)', [userId, examId, questionId]);
  const [rows] = await pool.execute('SELECT * FROM answers WHERE exam_id=? AND question_id=?', [examId, questionId]);
  return rows[0];
}

// ---------- create ----------
const createSchema = z.object({
  title: z.string().trim().min(2, 'Please give the exam a name').max(200),
  exam_mode: z.enum(['practice', 'mock', 'topic']),
  duration_minutes: z.coerce.number().int().min(5).max(360).nullable().optional(),
  question_ids: z.array(z.coerce.number().int().positive()).max(60).optional(),
  auto: z.object({
    subject_id: z.coerce.number().int().positive().optional(),
    topic: z.string().trim().max(160).optional(),
    counts: z.object({
      '2': z.coerce.number().int().min(0).max(20).default(0),
      '13': z.coerce.number().int().min(0).max(10).default(0),
      '16': z.coerce.number().int().min(0).max(5).default(0),
    }),
  }).optional(),
});

// POST /api/exams
r.post('/', requireAuth, asyncHandler(async (req, res) => {
  const b = createSchema.parse(req.body);
  let picked = []; // [{id, question_type, maximum_marks}]

  if (b.question_ids?.length) {
    const ids = [...new Set(b.question_ids)];
    const [rows] = await pool.query('SELECT id, question_type, maximum_marks FROM questions WHERE user_id=? AND id IN (?)', [req.user.id, ids]);
    if (rows.length !== ids.length) throw new HttpError(400, 'Some chosen questions could not be found.');
    picked = rows;
  } else if (b.auto) {
    for (const type of ['2', '13', '16']) {
      const n = b.auto.counts[type];
      if (!n) continue;
      const where = ['user_id = ?', 'question_type = ?']; const params = [req.user.id, type];
      if (b.auto.subject_id) { where.push('subject_id = ?'); params.push(b.auto.subject_id); }
      if (b.auto.topic) { where.push('(topic LIKE ? OR question_text LIKE ?)'); params.push(`%${b.auto.topic}%`, `%${b.auto.topic}%`); }
      const [rows] = await pool.query(
        `SELECT id, question_type, maximum_marks FROM questions WHERE ${where.join(' AND ')} ORDER BY RAND() LIMIT ${Number(n)}`, params);
      picked.push(...rows);
    }
  } else throw new HttpError(400, 'Choose some questions or how many of each type you want.');

  if (!picked.length) throw new HttpError(400, 'No questions match yet. Create practice questions first, then build your exam.');
  const order = { '2': 0, '13': 1, '16': 2 };
  picked.sort((a, c) => order[a.question_type] - order[c.question_type]);
  const totalMarks = picked.reduce((s, q) => s + q.maximum_marks, 0);
  let duration = b.duration_minutes ?? null;
  if (b.exam_mode === 'mock' && !duration) duration = Math.max(30, Math.ceil(totalMarks * 1.5));

  const examId = await withTransaction(async (conn) => {
    const [ins] = await conn.execute('INSERT INTO exams (user_id, title, exam_mode, duration_minutes) VALUES (?,?,?,?)',
      [req.user.id, b.title, b.exam_mode, duration]);
    await conn.query('INSERT INTO exam_questions (exam_id, question_id, question_order, maximum_marks) VALUES ?',
      [picked.map((q, i) => [ins.insertId, q.id, i + 1, q.maximum_marks])]);
    return ins.insertId;
  });
  res.status(201).json({ exam: { id: examId, title: b.title, exam_mode: b.exam_mode, duration_minutes: duration, question_count: picked.length, total_marks: totalMarks } });
}));

// ---------- list ----------
r.get('/', requireAuth, asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT e.id, e.title, e.exam_mode, e.duration_minutes, e.status, e.created_at, e.started_at, e.submitted_at,
            (SELECT COUNT(*) FROM exam_questions eq WHERE eq.exam_id = e.id) AS question_count,
            (SELECT COALESCE(SUM(eq.maximum_marks),0) FROM exam_questions eq WHERE eq.exam_id = e.id) AS total_marks,
            (SELECT COUNT(*) FROM answers a WHERE a.exam_id = e.id AND ((a.answer_text IS NOT NULL AND a.answer_text <> '')
               OR EXISTS (SELECT 1 FROM answer_diagrams d WHERE d.answer_id = a.id))) AS answered_count,
            er.total_marks AS scored_marks, er.percentage
       FROM exams e LEFT JOIN exam_results er ON er.exam_id = e.id
      WHERE e.user_id = ? ORDER BY e.created_at DESC`, [req.user.id]);
  res.json({ exams: rows });
}));

// ---------- detail ----------
r.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  const exam = await loadExam(req.user.id, Number(req.params.id));
  const finished = ['submitted', 'evaluated'].includes(exam.status);
  const [qs] = await pool.execute(
    `SELECT eq.question_order, eq.maximum_marks, q.id, q.question_text, q.question_type, q.question_format, q.topic,
            q.model_answer, q.marking_rubric_json
       FROM exam_questions eq JOIN questions q ON q.id = eq.question_id WHERE eq.exam_id = ? ORDER BY eq.question_order`, [exam.id]);
  const [ans] = await pool.execute(
    `SELECT a.question_id, a.answer_text, a.marked_for_review, a.updated_at, d.id AS diagram_id, d.diagram_name, d.updated_at AS diagram_updated_at
       FROM answers a LEFT JOIN answer_diagrams d ON d.answer_id = a.id WHERE a.exam_id = ?`, [exam.id]);

  const questions = qs.map(q => {
    const rubric = asJson(q.marking_rubric_json, {});
    const base = { id: q.id, order: q.question_order, question_text: q.question_text, question_type: q.question_type,
      maximum_marks: q.maximum_marks, question_format: q.question_format, topic: q.topic, diagram_required: !!rubric.diagram?.required };
    return finished ? { ...base, model_answer: q.model_answer, rubric } : base;
  });
  const answers = {};
  for (const a of ans) answers[a.question_id] = {
    answer_text: a.answer_text || '', marked_for_review: !!a.marked_for_review, updated_at: a.updated_at,
    diagram: a.diagram_id ? { id: a.diagram_id, name: a.diagram_name, updated_at: a.diagram_updated_at } : null,
  };
  res.json({
    exam: { id: exam.id, title: exam.title, exam_mode: exam.exam_mode, duration_minutes: exam.duration_minutes, status: exam.status,
            started_at: exam.started_at, submitted_at: exam.submitted_at, seconds_left: exam.seconds_left,
            total_marks: qs.reduce((s, q) => s + q.maximum_marks, 0) },
    questions, answers,
  });
}));

// ---------- start ----------
r.post('/:id/start', requireAuth, asyncHandler(async (req, res) => {
  const exam = await loadExam(req.user.id, Number(req.params.id));
  if (exam.status === 'draft') {
    await pool.execute("UPDATE exams SET status='in_progress', started_at=NOW() WHERE id=?", [exam.id]);
  } else if (exam.status !== 'in_progress') throw new HttpError(409, 'This exam has already been submitted.');
  res.json({ ok: true });
}));

// ---------- autosave an answer ----------
const answerSchema = z.object({
  answer_text: z.string().max(50000).optional(),
  marked_for_review: z.coerce.boolean().optional(),
});

r.put('/:id/answers/:qid', requireAuth, asyncHandler(async (req, res) => {
  const b = answerSchema.parse(req.body);
  const exam = await loadExam(req.user.id, Number(req.params.id));
  requireOpen(exam);
  const qid = Number(req.params.qid);
  await questionInExam(exam.id, qid);
  const a = await getOrCreateAnswer(req.user.id, exam.id, qid);
  await pool.execute('UPDATE answers SET answer_text=?, marked_for_review=? WHERE id=?',
    [b.answer_text ?? a.answer_text, b.marked_for_review === undefined ? a.marked_for_review : (b.marked_for_review ? 1 : 0), a.id]);
  res.json({ ok: true, saved_at: new Date().toISOString() });
}));

// ---------- diagrams ----------
const diagramSchema = z.object({
  name: z.string().trim().max(120).default('Diagram'),
  image: z.string().startsWith('data:image/png;base64,').max(7_000_000),
  shapes: z.array(z.any()).max(2000),
});

async function findDiagram(examId, qid) {
  const [rows] = await pool.execute(
    `SELECT d.* FROM answer_diagrams d JOIN answers a ON a.id = d.answer_id WHERE a.exam_id=? AND a.question_id=? ORDER BY d.id DESC LIMIT 1`, [examId, qid]);
  return rows[0] || null;
}

r.put('/:id/answers/:qid/diagram', requireAuth, asyncHandler(async (req, res) => {
  const b = diagramSchema.parse(req.body);
  const exam = await loadExam(req.user.id, Number(req.params.id));
  requireOpen(exam);
  const qid = Number(req.params.qid);
  await questionInExam(exam.id, qid);
  const a = await getOrCreateAnswer(req.user.id, exam.id, qid);

  const png = Buffer.from(b.image.split(',')[1], 'base64');
  if (png.length < 100 || png.subarray(1, 4).toString() !== 'PNG') throw new HttpError(400, 'That drawing could not be saved. Please try again.');
  ensureDir('diagrams');
  const id = crypto.randomUUID();
  const imgKey = `diagrams/${id}.png`, jsonKey = `diagrams/${id}.json`;
  fs.writeFileSync(keyToPath(imgKey), png);
  fs.writeFileSync(keyToPath(jsonKey), JSON.stringify(b.shapes));

  const old = await findDiagram(exam.id, qid);
  if (old) {
    await pool.execute('UPDATE answer_diagrams SET diagram_name=?, storage_key=?, json_storage_key=?, diagram_format=? WHERE id=?', [b.name, imgKey, jsonKey, 'png', old.id]);
    removeFile(old.storage_key); removeFile(old.json_storage_key);
  } else {
    await pool.execute('INSERT INTO answer_diagrams (answer_id, diagram_name, storage_key, json_storage_key, diagram_format) VALUES (?,?,?,?,?)',
      [a.id, b.name, imgKey, jsonKey, 'png']);
  }
  res.json({ ok: true, saved_at: new Date().toISOString() });
}));

r.get('/:id/answers/:qid/diagram', requireAuth, asyncHandler(async (req, res) => {
  const exam = await loadExam(req.user.id, Number(req.params.id));
  const d = await findDiagram(exam.id, Number(req.params.qid));
  if (!d) return res.json({ diagram: null });
  let shapes = [];
  try { shapes = JSON.parse(fs.readFileSync(keyToPath(d.json_storage_key), 'utf8')); } catch { /* image only */ }
  res.json({ diagram: { name: d.diagram_name, shapes, updated_at: d.updated_at } });
}));

r.get('/:id/answers/:qid/diagram/image', requireAuth, asyncHandler(async (req, res) => {
  const exam = await loadExam(req.user.id, Number(req.params.id));
  const d = await findDiagram(exam.id, Number(req.params.qid));
  if (!d || !fs.existsSync(keyToPath(d.storage_key))) throw new HttpError(404, 'No diagram saved');
  res.type('png').sendFile(keyToPath(d.storage_key));
}));

r.delete('/:id/answers/:qid/diagram', requireAuth, asyncHandler(async (req, res) => {
  const exam = await loadExam(req.user.id, Number(req.params.id));
  requireOpen(exam);
  const d = await findDiagram(exam.id, Number(req.params.qid));
  if (d) {
    await pool.execute('DELETE FROM answer_diagrams WHERE id=?', [d.id]);
    removeFile(d.storage_key); removeFile(d.json_storage_key);
  }
  res.json({ ok: true });
}));

// ---------- submit ----------
r.post('/:id/submit', requireAuth, asyncHandler(async (req, res) => {
  const exam = await loadExam(req.user.id, Number(req.params.id));
  if (exam.status === 'submitted' || exam.status === 'evaluated') return res.json({ ok: true, already: true });
  requireOpen(exam);
  await submitExam(exam.id);
  const [[row]] = await pool.execute(
    `SELECT (SELECT COUNT(*) FROM exam_questions WHERE exam_id=?) AS total,
            (SELECT COUNT(*) FROM answers a WHERE a.exam_id=? AND ((a.answer_text IS NOT NULL AND a.answer_text <> '')
               OR EXISTS (SELECT 1 FROM answer_diagrams d WHERE d.answer_id = a.id))) AS answered`, [exam.id, exam.id]);
  res.json({ ok: true, total: Number(row.total), answered: Number(row.answered) });
}));

// ---------- delete ----------
r.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const exam = await loadExam(req.user.id, Number(req.params.id));
  const [files] = await pool.execute(
    `SELECT d.storage_key, d.json_storage_key FROM answer_diagrams d JOIN answers a ON a.id = d.answer_id WHERE a.exam_id=?`, [exam.id]);
  await pool.execute('DELETE FROM exams WHERE id=?', [exam.id]);
  for (const f of files) { removeFile(f.storage_key); removeFile(f.json_storage_key); }
  res.json({ ok: true });
}));

export default r;
