import { Router } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import { z } from 'zod';
import { pool, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler, asJson } from '../utils/httpError.js';
import { askClaudeJson } from '../services/claude.js';
import { ensureDir, keyToPath, removeFile } from '../utils/files.js';

const r = Router();
r.use(requireAuth);

const questionInput = z.object({
  question_type: z.enum(['multiple_choice','multiple_select','true_false','fill_blank','short_answer','descriptive','math','programming','diagram']).default('descriptive'),
  question_text: z.string().trim().min(5).max(5000),
  options: z.array(z.string().trim().min(1).max(500)).min(2).max(8).optional(),
  expected_answer: z.string().trim().min(2).max(20000),
  maximum_marks: z.coerce.number().min(0.5).max(100),
  rubric: z.object({ criteria: z.array(z.object({ name: z.string().trim().min(1).max(120), marks: z.coerce.number().min(0).max(100), description: z.string().max(600).default('') })).min(1).max(20) }),
}).superRefine((question, ctx) => {
  if (['multiple_choice','multiple_select'].includes(question.question_type) && !question.options) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['options'], message: 'Choice questions need at least two options.' });
});
const createInput = z.object({
  group_id: z.coerce.number().int().positive(), title: z.string().trim().min(2).max(200),
  subject: z.string().trim().min(2).max(160), instructions: z.string().max(5000).optional().nullable(),
  starts_at: z.string().datetime(), ends_at: z.string().datetime(), duration_minutes: z.coerce.number().int().min(5).max(360),
  questions: z.array(questionInput).min(1).max(80), publish: z.coerce.boolean().default(false),
});

async function teacherExam(userId, examId) {
  const [rows] = await pool.execute('SELECT * FROM formal_exams WHERE id=? AND teacher_id=?', [examId,userId]);
  if (!rows[0]) throw new HttpError(404, 'Formal examination not found.');
  return rows[0];
}

async function studentExam(userId, examId) {
  const [rows] = await pool.execute(
    `SELECT f.* FROM formal_exams f JOIN group_members m ON m.group_id=f.group_id
      WHERE f.id=? AND m.user_id=? AND m.status='active'`, [examId,userId]);
  if (!rows[0]) throw new HttpError(404, 'Formal examination not found for your classrooms.');
  return rows[0];
}

async function attemptDeadline(attempt, exam) {
  const start = new Date(attempt.started_at).getTime();
  const durationEnd = start + Number(exam.duration_minutes) * 60_000;
  const examEnd = new Date(exam.ends_at).getTime();
  return Math.min(durationEnd, examEnd);
}

async function loadAttemptAnswers(attemptId) {
  const [rows] = await pool.execute('SELECT question_id,answer_text,updated_at,diagram_storage_key FROM formal_exam_answers WHERE attempt_id=?', [attemptId]);
  return Object.fromEntries(rows.map((row) => [row.question_id, { answer_text: row.answer_text || '', diagram_saved: !!row.diagram_storage_key, updated_at: row.updated_at }]));
}

async function formalAnswerDiagram(attemptId, questionId) {
  const [[row]] = await pool.execute('SELECT diagram_storage_key,diagram_json_storage_key FROM formal_exam_answers WHERE attempt_id=? AND question_id=?', [attemptId,questionId]);
  return row || null;
}

r.get('/', asyncHandler(async (req, res) => {
  let exams;
  if (req.user.role === 'teacher') {
    [exams] = await pool.execute(
      `SELECT f.*,g.name AS classroom_name,
              (SELECT COUNT(*) FROM group_members m WHERE m.group_id=f.group_id AND m.status='active') AS student_count,
              (SELECT COUNT(*) FROM formal_exam_attempts a WHERE a.exam_id=f.id AND a.status IN ('submitted','review')) AS pending_review_count
         FROM formal_exams f JOIN class_groups g ON g.id=f.group_id WHERE f.teacher_id=? ORDER BY f.starts_at DESC`, [req.user.id]);
  } else if (req.user.role === 'student') {
    [exams] = await pool.execute(
      `SELECT f.id,f.group_id,f.title,f.subject,f.starts_at,f.ends_at,f.duration_minutes,f.status,g.name AS classroom_name,
              a.id AS attempt_id,a.status AS attempt_status,a.awarded_marks,a.maximum_marks,a.percentage
         FROM formal_exams f JOIN class_groups g ON g.id=f.group_id
         JOIN group_members m ON m.group_id=f.group_id AND m.user_id=? AND m.status='active'
         LEFT JOIN formal_exam_attempts a ON a.exam_id=f.id AND a.student_id=?
        WHERE f.status='published' ORDER BY f.starts_at`, [req.user.id,req.user.id]);
  } else exams = [];
  res.json({ exams });
}));

r.post('/', requireRole('teacher'), asyncHandler(async (req, res) => {
  const body = createInput.parse(req.body);
  if (new Date(body.ends_at) <= new Date(body.starts_at)) throw new HttpError(400, 'End time must be after start time.');
  const [groups] = await pool.execute("SELECT id FROM class_groups WHERE id=? AND teacher_id=? AND status='active'", [body.group_id,req.user.id]);
  if (!groups[0]) throw new HttpError(404, 'Classroom not found.');
  const examId = await withTransaction(async (conn) => {
    const [created] = await conn.execute(
      `INSERT INTO formal_exams (teacher_id,group_id,title,subject,instructions,starts_at,ends_at,duration_minutes,status)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [req.user.id,body.group_id,body.title,body.subject,body.instructions || null,new Date(body.starts_at),new Date(body.ends_at),body.duration_minutes,body.publish ? 'published' : 'draft']);
    for (let index=0; index<body.questions.length; index+=1) {
      const q = body.questions[index];
      await conn.execute(
        `INSERT INTO formal_exam_questions (exam_id,question_order,question_type,question_text,options_json,expected_answer,rubric_json,maximum_marks)
         VALUES (?,?,?,?,?,?,?,?)`,
        [created.insertId,index+1,q.question_type,q.question_text,q.options ? JSON.stringify(q.options) : null,q.expected_answer,JSON.stringify(q.rubric),q.maximum_marks]);
    }
    return created.insertId;
  });
  res.status(201).json({ exam_id: examId, title: body.title, total_marks: body.questions.reduce((sum,q) => sum+q.maximum_marks,0), status: body.publish ? 'published' : 'draft' });
}));

r.get('/:id/attempts', requireRole('teacher'), asyncHandler(async (req, res) => {
  const exam = await teacherExam(req.user.id, Number(req.params.id));
  await pool.execute(
    `UPDATE formal_exam_attempts a JOIN formal_exams f ON f.id=a.exam_id
        SET a.status='submitted',a.submitted_at=NOW()
      WHERE a.exam_id=? AND a.status='in_progress'
        AND NOW()>=LEAST(DATE_ADD(a.started_at,INTERVAL f.duration_minutes MINUTE),f.ends_at)`, [exam.id]);
  await pool.execute(
    `UPDATE formal_exam_answers a JOIN formal_exam_attempts t ON t.id=a.attempt_id
        SET a.submitted_at=COALESCE(a.submitted_at,NOW())
      WHERE t.exam_id=? AND t.status='submitted' AND a.submitted_at IS NULL`, [exam.id]);
  const [attempts] = await pool.execute(
    `SELECT a.id,a.student_id,u.name AS student_name,u.email,a.status,a.started_at,a.submitted_at,a.awarded_marks,a.maximum_marks,a.percentage
       FROM formal_exam_attempts a JOIN users u ON u.id=a.student_id WHERE a.exam_id=? ORDER BY a.submitted_at DESC,u.name`, [exam.id]);
  res.json({ attempts });
}));

r.get('/:id/attempts/:attemptId', requireRole('teacher'), asyncHandler(async (req, res) => {
  const exam = await teacherExam(req.user.id, Number(req.params.id));
  const [attempts] = await pool.execute('SELECT * FROM formal_exam_attempts WHERE id=? AND exam_id=?', [Number(req.params.attemptId),exam.id]);
  if (!attempts[0]) throw new HttpError(404, 'Attempt not found.');
  const [questions] = await pool.execute(
    `SELECT q.*,a.answer_text,a.diagram_storage_key,g.ai_marks,g.final_marks,g.criteria_json,g.feedback,g.confidence,g.manual_review,g.reviewer_id
       FROM formal_exam_questions q LEFT JOIN formal_exam_answers a ON a.question_id=q.id AND a.attempt_id=?
       LEFT JOIN formal_exam_grades g ON g.question_id=q.id AND g.attempt_id=?
      WHERE q.exam_id=? ORDER BY q.question_order`, [attempts[0].id,attempts[0].id,exam.id]);
  res.json({ attempt: attempts[0], questions: questions.map((q) => ({ ...q, diagram_storage_key: !!q.diagram_storage_key, rubric: asJson(q.rubric_json,{}), criteria: asJson(q.criteria_json,[]), options: asJson(q.options_json,[]) })) });
}));

r.get('/:id/attempts/:attemptId/answers/:questionId/diagram/image', requireRole('teacher'), asyncHandler(async (req,res)=>{
  const exam=await teacherExam(req.user.id,Number(req.params.id));
  const [[attempt]]=await pool.execute('SELECT id FROM formal_exam_attempts WHERE id=? AND exam_id=?',[Number(req.params.attemptId),exam.id]);
  if(!attempt)throw new HttpError(404,'Attempt not found.');
  const diagram=await formalAnswerDiagram(attempt.id,Number(req.params.questionId));
  if(!diagram?.diagram_storage_key||!fs.existsSync(keyToPath(diagram.diagram_storage_key)))throw new HttpError(404,'No diagram was submitted.');
  res.type('png').sendFile(keyToPath(diagram.diagram_storage_key));
}));

r.get('/:id', asyncHandler(async (req, res) => {
  const examId = Number(req.params.id);
  const isTeacher = req.user.role === 'teacher';
  const exam = isTeacher ? await teacherExam(req.user.id,examId) : await studentExam(req.user.id,examId);
  if (!isTeacher && exam.status !== 'published') throw new HttpError(404, 'Formal examination not found.');
  const [questions] = await pool.execute('SELECT id,question_order,question_type,question_text,options_json,maximum_marks FROM formal_exam_questions WHERE exam_id=? ORDER BY question_order', [examId]);
  let attempt = null, answers = {}, grades = [];
  if (!isTeacher) {
    const [found] = await pool.execute('SELECT * FROM formal_exam_attempts WHERE exam_id=? AND student_id=?', [examId,req.user.id]);
    attempt = found[0] || null;
    if (attempt?.status === 'in_progress' && Date.now() >= await attemptDeadline(attempt,exam)) {
      await pool.execute("UPDATE formal_exam_attempts SET status='submitted',submitted_at=NOW() WHERE id=? AND status='in_progress'", [attempt.id]);
      attempt.status='submitted';
    }
    if (attempt) answers = await loadAttemptAnswers(attempt.id);
    if (attempt?.status === 'finalized') {
      [grades] = await pool.execute('SELECT question_id,ai_marks,final_marks,criteria_json,feedback,confidence,manual_review FROM formal_exam_grades WHERE attempt_id=?', [attempt.id]);
      grades = grades.map((grade) => ({ ...grade, criteria: asJson(grade.criteria_json,[]) }));
    }
  }
  res.json({ exam: { id: exam.id,title: exam.title,subject: exam.subject,group_id: exam.group_id,
    classroom_name: exam.classroom_name || null,instructions: exam.instructions,starts_at: exam.starts_at,ends_at: exam.ends_at,
    duration_minutes: exam.duration_minutes,status: exam.status,
    total_marks: questions.reduce((sum,q) => sum+Number(q.maximum_marks),0) },
    questions: questions.map((q) => ({ id:q.id,order:q.question_order,type:q.question_type,text:q.question_text,
      options:asJson(q.options_json,[]),maximum_marks:q.maximum_marks })), attempt, answers, grades });
}));

r.post('/:id/start', requireRole('student'), asyncHandler(async (req, res) => {
  const exam = await studentExam(req.user.id,Number(req.params.id));
  if (exam.status !== 'published') throw new HttpError(409,'This examination is not open.');
  const now = Date.now();
  if (now < new Date(exam.starts_at).getTime()) throw new HttpError(409,'This examination has not started yet.');
  if (now >= new Date(exam.ends_at).getTime()) throw new HttpError(409,'The examination window has ended.');
  const [[{ maximum }]] = await pool.execute('SELECT COALESCE(SUM(maximum_marks),0) AS maximum FROM formal_exam_questions WHERE exam_id=?', [exam.id]);
  await pool.execute('INSERT IGNORE INTO formal_exam_attempts (exam_id,student_id,maximum_marks) VALUES (?,?,?)', [exam.id,req.user.id,maximum]);
  const [attempts] = await pool.execute('SELECT * FROM formal_exam_attempts WHERE exam_id=? AND student_id=?', [exam.id,req.user.id]);
  if (attempts[0].status !== 'in_progress') throw new HttpError(409,'You have already submitted this examination.');
  if (Date.now() >= await attemptDeadline(attempts[0],exam)) {
    await pool.execute("UPDATE formal_exam_attempts SET status='submitted',submitted_at=NOW() WHERE id=?", [attempts[0].id]);
    throw new HttpError(409,'The time allowed for this examination has ended.');
  }
  res.json({ attempt_id:attempts[0].id,started_at:attempts[0].started_at });
}));

r.put('/:id/answers/:questionId', requireRole('student'), asyncHandler(async (req,res) => {
  const exam = await studentExam(req.user.id,Number(req.params.id));
  const [attempts] = await pool.execute("SELECT * FROM formal_exam_attempts WHERE exam_id=? AND student_id=? AND status='in_progress'", [exam.id,req.user.id]);
  if (!attempts[0]) throw new HttpError(409,'Start the examination before saving answers.');
  const attempt=attempts[0];
  if (Date.now() >= await attemptDeadline(attempt,exam)) {
    await pool.execute("UPDATE formal_exam_attempts SET status='submitted',submitted_at=NOW() WHERE id=?", [attempt.id]);
    throw new HttpError(409,'Time is up. Your examination has been submitted.');
  }
  const { answer_text } = z.object({ answer_text:z.string().max(50000) }).parse(req.body);
  const questionId=Number(req.params.questionId);
  const [question] = await pool.execute('SELECT id FROM formal_exam_questions WHERE id=? AND exam_id=?', [questionId,exam.id]);
  if (!question[0]) throw new HttpError(404,'Question not found in this examination.');
  await pool.execute(
    `INSERT INTO formal_exam_answers (attempt_id,question_id,answer_text) VALUES (?,?,?)
     ON DUPLICATE KEY UPDATE answer_text=VALUES(answer_text)`, [attempt.id,questionId,answer_text]);
  res.json({ ok:true,saved_at:new Date().toISOString() });
}));

const formalDiagramInput=z.object({image:z.string().startsWith('data:image/png;base64,').max(7_000_000),shapes:z.array(z.any()).max(2000)});
r.get('/:id/answers/:questionId/diagram',requireRole('student'),asyncHandler(async(req,res)=>{
  const exam=await studentExam(req.user.id,Number(req.params.id));
  const [[attempt]]=await pool.execute("SELECT id,status FROM formal_exam_attempts WHERE exam_id=? AND student_id=?",[exam.id,req.user.id]);
  if(!attempt)throw new HttpError(404,'Examination attempt not found.');
  const qid=Number(req.params.questionId);const [[question]]=await pool.execute('SELECT id FROM formal_exam_questions WHERE id=? AND exam_id=?',[qid,exam.id]);
  if(!question)throw new HttpError(404,'Question not found.');
  const diagram=await formalAnswerDiagram(attempt.id,qid);let shapes=[];
  if(diagram?.diagram_json_storage_key&&fs.existsSync(keyToPath(diagram.diagram_json_storage_key)))try{shapes=JSON.parse(fs.readFileSync(keyToPath(diagram.diagram_json_storage_key),'utf8'));}catch{}
  res.json({diagram:diagram?{shapes}:null});
}));

r.put('/:id/answers/:questionId/diagram',requireRole('student'),asyncHandler(async(req,res)=>{
  const body=formalDiagramInput.parse(req.body),exam=await studentExam(req.user.id,Number(req.params.id));
  const [[attempt]]=await pool.execute("SELECT * FROM formal_exam_attempts WHERE exam_id=? AND student_id=? AND status='in_progress'",[exam.id,req.user.id]);
  if(!attempt)throw new HttpError(409,'Start an open examination before saving a diagram.');
  if(Date.now()>=await attemptDeadline(attempt,exam)){await pool.execute("UPDATE formal_exam_attempts SET status='submitted',submitted_at=NOW() WHERE id=?",[attempt.id]);throw new HttpError(409,'Time is up. Your examination has been submitted.');}
  const qid=Number(req.params.questionId);const [[question]]=await pool.execute('SELECT id FROM formal_exam_questions WHERE id=? AND exam_id=?',[qid,exam.id]);
  if(!question)throw new HttpError(404,'Question not found.');
  const png=Buffer.from(body.image.split(',')[1],'base64');if(png.length<100||png.subarray(1,4).toString()!=='PNG')throw new HttpError(400,'That drawing could not be saved.');
  ensureDir('formal-exam-diagrams');const token=crypto.randomUUID(),imageKey=`formal-exam-diagrams/${token}.png`,jsonKey=`formal-exam-diagrams/${token}.json`;
  const old=await formalAnswerDiagram(attempt.id,qid);
  try{
    fs.writeFileSync(keyToPath(imageKey),png);fs.writeFileSync(keyToPath(jsonKey),JSON.stringify(body.shapes));
    await pool.execute(`INSERT INTO formal_exam_answers (attempt_id,question_id,diagram_storage_key,diagram_json_storage_key) VALUES (?,?,?,?)
      ON DUPLICATE KEY UPDATE diagram_storage_key=VALUES(diagram_storage_key),diagram_json_storage_key=VALUES(diagram_json_storage_key)`,[attempt.id,qid,imageKey,jsonKey]);
  }catch(error){removeFile(imageKey);removeFile(jsonKey);throw error;}
  if(old){removeFile(old.diagram_storage_key);removeFile(old.diagram_json_storage_key);}
  res.json({ok:true,saved_at:new Date().toISOString()});
}));

r.post('/:id/submit', requireRole('student'), asyncHandler(async (req,res) => {
  const exam = await studentExam(req.user.id,Number(req.params.id));
  const [attempts] = await pool.execute('SELECT * FROM formal_exam_attempts WHERE exam_id=? AND student_id=?', [exam.id,req.user.id]);
  if (!attempts[0]) throw new HttpError(409,'There is no open attempt to submit.');
  if (attempts[0].status !== 'in_progress') return res.json({ ok:true,already:true });
  await pool.execute("UPDATE formal_exam_attempts SET status='submitted',submitted_at=NOW() WHERE id=?", [attempts[0].id]);
  await pool.execute('UPDATE formal_exam_answers SET submitted_at=NOW() WHERE attempt_id=? AND submitted_at IS NULL', [attempts[0].id]);
  res.json({ ok:true });
}));

const gradeResult = z.object({
  awarded_marks:z.number().min(0),confidence:z.enum(['low','medium','high']),feedback:z.string().max(4000),
  criteria:z.array(z.object({name:z.string().max(120),marks:z.number().min(0),evidence:z.string().max(300)})).min(1),
});

r.post('/:id/attempts/:attemptId/grade', requireRole('teacher'), asyncHandler(async (req,res) => {
  const exam=await teacherExam(req.user.id,Number(req.params.id));
  const [attempts]=await pool.execute("SELECT * FROM formal_exam_attempts WHERE id=? AND exam_id=? AND status IN ('submitted','review')",[Number(req.params.attemptId),exam.id]);
  if (!attempts[0]) throw new HttpError(409,'The student must submit before AI grading.');
  const attempt=attempts[0];
  const [questions]=await pool.execute(
    `SELECT q.*,a.answer_text,a.diagram_storage_key FROM formal_exam_questions q LEFT JOIN formal_exam_answers a ON a.question_id=q.id AND a.attempt_id=?
      WHERE q.exam_id=? ORDER BY q.question_order`,[attempt.id,exam.id]);
  const grades=[];
  for (const question of questions) {
    const rubric=asJson(question.rubric_json,{}), answer=question.answer_text || '';
    const parts=[];
    if(question.diagram_storage_key&&fs.existsSync(keyToPath(question.diagram_storage_key)))parts.push({inlineData:{mimeType:'image/png',data:fs.readFileSync(keyToPath(question.diagram_storage_key)).toString('base64')}});
    const raw=await askClaudeJson({
      userId:req.user.id,purpose:'formal_exam_ai_review',
      system:'You provide a provisional examination marking suggestion for teacher review. Grade only submitted text or attached diagram against the question and rubric. Evidence must be a short exact quotation from student text or "not found". Never invent evidence. Diagram-based judgments always require teacher review. Return JSON only.',
      parts,
      prompt:`Question: ${question.question_text}\nMaximum marks: ${question.maximum_marks}\nExpected answer: ${question.expected_answer}\nRubric: ${JSON.stringify(rubric)}\nStudent answer: ${answer || '(blank)'}\nEvaluate the submitted answer and diagram if attached. Return {"awarded_marks":number,"confidence":"low|medium|high","feedback":"...","criteria":[{"name":"...","marks":number,"evidence":"exact quote or not found"}]}. For image-only evidence, use "not found" and low confidence; teacher must review.`,
      maxTokens:1600,
    });
    const parsed=gradeResult.safeParse(raw);
    if (!parsed.success) throw new HttpError(502,'Claude returned grading feedback in an invalid format.');
    const evidenceValid=parsed.data.criteria.every((item)=>item.evidence && item.evidence!=='not found' && answer.toLowerCase().includes(item.evidence.trim().toLowerCase()));
    const awarded=Math.min(Number(question.maximum_marks),Math.max(0,Math.round(parsed.data.awarded_marks*2)/2));
    grades.push({question,criteria:parsed.data.criteria,awarded,confidence:parsed.data.confidence,feedback:parsed.data.feedback,manualReview:!evidenceValid || parsed.data.confidence==='low' || !!question.diagram_storage_key});
  }
  await withTransaction(async (conn)=>{
    for (const item of grades) await conn.execute(
      `INSERT INTO formal_exam_grades (attempt_id,question_id,ai_marks,criteria_json,expected_answer_snapshot,feedback,confidence,manual_review)
       VALUES (?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE ai_marks=VALUES(ai_marks),criteria_json=VALUES(criteria_json),
       expected_answer_snapshot=VALUES(expected_answer_snapshot),feedback=VALUES(feedback),confidence=VALUES(confidence),manual_review=VALUES(manual_review),final_marks=NULL,reviewer_id=NULL,reviewed_at=NULL`,
      [attempt.id,item.question.id,item.awarded,JSON.stringify(item.criteria),item.question.expected_answer,item.feedback,item.confidence,item.manualReview?1:0]);
    await conn.execute("UPDATE formal_exam_attempts SET status='review' WHERE id=?",[attempt.id]);
  });
  res.json({ok:true,manual_review_required:grades.some((item)=>item.manualReview),questions:grades.map((item)=>({question_id:item.question.id,ai_marks:item.awarded,maximum_marks:item.question.maximum_marks,criteria:item.criteria,feedback:item.feedback,confidence:item.confidence,manual_review:item.manualReview}))});
}));

r.put('/:id/attempts/:attemptId/review', requireRole('teacher'), asyncHandler(async (req,res) => {
  const exam=await teacherExam(req.user.id,Number(req.params.id));
  const [attempts]=await pool.execute("SELECT * FROM formal_exam_attempts WHERE id=? AND exam_id=? AND status='review'",[Number(req.params.attemptId),exam.id]);
  if (!attempts[0]) throw new HttpError(409,'Run AI review first, then review every answer before finalizing marks.');
  const updates=z.object({questions:z.array(z.object({question_id:z.coerce.number().int().positive(),final_marks:z.coerce.number().min(0),feedback:z.string().max(4000).optional().default('')})).min(1)}).parse(req.body).questions;
  const [questions]=await pool.execute('SELECT id,maximum_marks FROM formal_exam_questions WHERE exam_id=? ORDER BY question_order',[exam.id]);
  if (updates.length!==questions.length || new Set(updates.map((item)=>item.question_id)).size!==questions.length) throw new HttpError(400,'Review every question exactly once.');
  const byId=new Map(questions.map((item)=>[Number(item.id),item]));
  for (const update of updates) if (!byId.has(update.question_id) || update.final_marks>Number(byId.get(update.question_id).maximum_marks)) throw new HttpError(400,'A reviewed score is outside its question mark limit.');
  const total=updates.reduce((sum,item)=>sum+item.final_marks,0), maximum=questions.reduce((sum,item)=>sum+Number(item.maximum_marks),0);
  await withTransaction(async(conn)=>{
    for (const update of updates) {
      const [prior]=await conn.execute('SELECT ai_marks FROM formal_exam_grades WHERE attempt_id=? AND question_id=?',[attempts[0].id,update.question_id]);
      if (!prior[0]) throw new HttpError(409,'AI grading is missing for one or more questions.');
      await conn.execute('INSERT INTO formal_teacher_reviews (attempt_id,question_id,teacher_id,previous_marks,final_marks,feedback) VALUES (?,?,?,?,?,?)',
        [attempts[0].id,update.question_id,req.user.id,prior[0].ai_marks,update.final_marks,update.feedback]);
      await conn.execute("UPDATE formal_exam_grades SET final_marks=?,feedback=IF(?='',feedback,?),reviewer_id=?,reviewed_at=NOW(),manual_review=0 WHERE attempt_id=? AND question_id=?",
        [update.final_marks,update.feedback,update.feedback,req.user.id,attempts[0].id,update.question_id]);
    }
    await conn.execute("UPDATE formal_exam_attempts SET status='finalized',finalized_at=NOW(),awarded_marks=?,maximum_marks=?,percentage=? WHERE id=?",
      [total,maximum,maximum?total*100/maximum:0,attempts[0].id]);
  });
  res.json({ok:true,result:{awarded_marks:total,maximum_marks:maximum,percentage:maximum?Math.round(total*10000/maximum)/100:0,official:true}});
}));

export default r;
