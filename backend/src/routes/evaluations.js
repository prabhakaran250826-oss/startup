import { Router } from 'express';
import fs from 'fs';
import { z } from 'zod';
import { pool, withTransaction } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError, asyncHandler, asJson } from '../utils/httpError.js';
import { keyToPath } from '../utils/files.js';
import { askClaudeJson } from '../services/claude.js';

const r = Router();

r.get('/exams/:id', requireAuth, asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT er.total_marks, er.maximum_marks, er.percentage, er.evaluation_status,
            e.question_id, e.awarded_marks, e.maximum_marks AS question_maximum, e.criterion_scores_json,
            e.feedback, e.confidence_level, e.manual_review
       FROM exam_results er LEFT JOIN evaluations e ON e.exam_id=er.exam_id AND e.user_id=er.user_id
      WHERE er.exam_id=? AND er.user_id=?`, [Number(req.params.id), req.user.id]);
  if (!rows.length) return res.json({ result: null });
  const first = rows[0];
  res.json({ result: { exam_id: Number(req.params.id), total_marks: first.total_marks,
    maximum_marks: first.maximum_marks, percentage: first.percentage,
    evaluation_status: first.evaluation_status, official: false,
    questions: rows.filter((x) => x.question_id !== null).map((x) => ({ question_id: x.question_id,
      awarded_marks: x.awarded_marks, maximum_marks: x.question_maximum,
      criteria: asJson(x.criterion_scores_json, []), feedback: x.feedback,
      confidence: x.confidence_level, manual_review: !!x.manual_review })) } });
}));

const gradeSchema = z.object({
  questions: z.array(z.object({
    question_id: z.number().int().positive(),
    awarded_marks: z.number().min(0),
    criteria: z.array(z.object({ name: z.string().max(120), marks: z.number().min(0), evidence: z.string().max(300) })).min(1),
    feedback: z.string(),
    confidence: z.enum(['low', 'medium', 'high']),
    manual_review: z.boolean(),
  })),
});

function hasVerbatimEvidence(answer, evidence) {
  if (!evidence || evidence === 'not found' || evidence === 'unclear') return false;
  return answer.toLocaleLowerCase().includes(evidence.trim().toLocaleLowerCase());
}

// POST /api/evaluations/exams/:id — saves a practice evaluation, never an official mark.
r.post('/exams/:id', requireAuth, asyncHandler(async (req, res) => {
  const examId = Number(req.params.id);
  const [exams] = await pool.execute('SELECT * FROM exams WHERE id=? AND user_id=?', [examId, req.user.id]);
  const exam = exams[0];
  if (!exam) throw new HttpError(404, 'Exam not found');
  if (!['submitted', 'evaluated'].includes(exam.status)) throw new HttpError(409, 'Submit the exam before requesting feedback.');

  const [rows] = await pool.execute(
    `SELECT q.id, q.question_text, q.model_answer, q.marking_rubric_json, eq.maximum_marks,
            COALESCE(a.answer_text, '') AS answer_text, d.storage_key AS diagram_key
       FROM exam_questions eq JOIN questions q ON q.id=eq.question_id
       LEFT JOIN answers a ON a.exam_id=eq.exam_id AND a.question_id=q.id
       LEFT JOIN answer_diagrams d ON d.answer_id=a.id
      WHERE eq.exam_id=? ORDER BY eq.question_order`, [examId]);
  if (!rows.length) throw new HttpError(400, 'This exam has no questions to evaluate.');

  const evaluations = [];
  for (const row of rows) {
    const rubric = asJson(row.marking_rubric_json, {});
    const answer = row.answer_text || '';
    const parts = [];
    if (row.diagram_key) {
      const imagePath = keyToPath(row.diagram_key);
      if (fs.existsSync(imagePath)) parts.push({ inlineData: { mimeType: 'image/png', data: fs.readFileSync(imagePath).toString('base64') } });
    }
    const raw = await askClaudeJson({
      userId: req.user.id,
      purpose: 'evaluate_practice_exam',
      system: 'You are a careful educational practice examiner. Grade only the submitted answer and visible diagram against the question and rubric. Never infer unreadable content. Do not invent evidence: each evidence value must be a short exact quotation from the student answer, or "not found". If evidence is unclear or the answer is subjective, set manual_review true. Return JSON only.',
      prompt: `Question: ${row.question_text}\nMaximum marks: ${row.maximum_marks}\nExpected answer: ${row.model_answer}\nRubric: ${JSON.stringify(rubric)}\nStudent answer: ${answer || '(blank)'}\n${row.diagram_key ? 'An answer diagram is attached. Evaluate only visible details.' : ''}\nReturn {"awarded_marks":number,"criteria":[{"name":string,"marks":number,"evidence":string}],"feedback":string,"confidence":"low|medium|high","manual_review":boolean}.`,
      parts,
      maxTokens: 1800,
    });
    const parsed = gradeSchema.shape.questions.element.safeParse({ question_id: row.id, ...raw });
    if (!parsed.success) throw new HttpError(502, 'Claude returned grading feedback in an invalid format. Please try again.');
    const value = parsed.data;
    const evidenceValid = value.criteria.length > 0 && value.criteria.every((c) => hasVerbatimEvidence(answer, c.evidence));
    const awarded = Math.min(Number(row.maximum_marks), Math.max(0, Math.round(value.awarded_marks * 2) / 2));
    evaluations.push({ row, rubric, answer, value: { ...value, awarded_marks: awarded, manual_review: value.manual_review || !evidenceValid || value.confidence === 'low' } });
  }

  const total = evaluations.reduce((sum, item) => sum + item.value.awarded_marks, 0);
  const maximum = evaluations.reduce((sum, item) => sum + Number(item.row.maximum_marks), 0);
  const needsReview = evaluations.some((item) => item.value.manual_review);
  await withTransaction(async (conn) => {
    await conn.execute('DELETE FROM evaluations WHERE exam_id=? AND user_id=?', [examId, req.user.id]);
    for (const item of evaluations) {
      const { row, value } = item;
      const criteria = value.criteria.map((c) => ({ ...c, marks: Math.min(Number(row.maximum_marks), Math.max(0, c.marks)) }));
      await conn.execute(
        `INSERT INTO evaluations (user_id, exam_id, question_id, awarded_marks, maximum_marks, percentage,
          criterion_scores_json, correct_points_json, missing_points_json, mistakes_json, feedback,
          model_answer_snapshot, confidence_level, manual_review, model_name)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [req.user.id, examId, row.id, value.awarded_marks, row.maximum_marks,
          row.maximum_marks ? value.awarded_marks * 100 / row.maximum_marks : 0,
          JSON.stringify(criteria), JSON.stringify(criteria.filter((c) => c.marks > 0).map((c) => c.name)),
          JSON.stringify(criteria.filter((c) => c.marks === 0).map((c) => c.name)),
          JSON.stringify([]), value.feedback.slice(0, 4000), row.model_answer,
          value.confidence, value.manual_review ? 1 : 0, process.env.CLAUDE_MODEL || 'claude-sonnet-4-6']);
    }
    await conn.execute(
      `INSERT INTO exam_results (user_id, exam_id, total_marks, maximum_marks, percentage, evaluation_status)
       VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE total_marks=VALUES(total_marks), maximum_marks=VALUES(maximum_marks),
       percentage=VALUES(percentage), evaluation_status=VALUES(evaluation_status)`,
      [req.user.id, examId, total, maximum, maximum ? total * 100 / maximum : 0, needsReview ? 'partial' : 'complete']);
    await conn.execute("UPDATE exams SET status='evaluated' WHERE id=?", [examId]);
  });

  res.json({
    result: { exam_id: examId, total_marks: total, maximum_marks: maximum,
      percentage: maximum ? Math.round(total * 10000 / maximum) / 100 : 0,
      evaluation_status: needsReview ? 'partial' : 'complete', official: false },
    questions: evaluations.map(({ row, value }) => ({ question_id: row.id, awarded_marks: value.awarded_marks,
      maximum_marks: row.maximum_marks, feedback: value.feedback, criteria: value.criteria,
      confidence: value.confidence, manual_review: value.manual_review })),
  });
}));

export default r;
