import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { pool } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';

const r = Router();
r.use(requireAuth);
const requireClassroomManager=(req,_res,next)=>
  req.user?.role==='teacher'||req.user?.role==='admin' ? next() : next(new HttpError(403,'Forbidden'));

r.get('/', asyncHandler(async (req, res) => {
  let classrooms;
  if (req.user.role === 'teacher') {
    [classrooms] = await pool.execute(
      `SELECT g.id, g.name, g.subject, g.description, g.academic_year, g.join_code, g.created_at,
              (SELECT COUNT(*) FROM group_members m WHERE m.group_id=g.id AND m.status='active') AS member_count,
              (SELECT COUNT(*) FROM group_members m WHERE m.group_id=g.id AND m.status='pending') AS pending_count
         FROM class_groups g WHERE g.teacher_id=? AND g.status='active' ORDER BY g.created_at DESC`, [req.user.id]);
  } else if(req.user.role==='student') {
    [classrooms] = await pool.execute(
      `SELECT g.id, g.name, g.subject, g.description, g.academic_year, g.created_at, m.status AS membership_status,
              u.name AS teacher_name
         FROM group_members m JOIN class_groups g ON g.id=m.group_id JOIN users u ON u.id=g.teacher_id
        WHERE m.user_id=? AND g.status='active' ORDER BY g.created_at DESC`, [req.user.id]);
  } else {
    [classrooms] = await pool.execute(
      `SELECT g.id,g.name,g.subject,g.description,g.academic_year,g.join_code,g.created_at,u.name AS teacher_name,
              (SELECT COUNT(*) FROM group_members m WHERE m.group_id=g.id AND m.status='active') AS member_count,
              (SELECT COUNT(*) FROM group_members m WHERE m.group_id=g.id AND m.status='pending') AS pending_count
         FROM class_groups g JOIN users u ON u.id=g.teacher_id WHERE g.status='active' ORDER BY g.created_at DESC`);
  }
  res.json({ classrooms });
}));

r.post('/', requireRole('teacher'), asyncHandler(async (req, res) => {
  const body = z.object({
    name: z.string().trim().min(2).max(160),
    subject: z.string().trim().min(2).max(160),
    description: z.string().trim().max(1000).optional().nullable(),
    academic_year: z.string().trim().max(40).optional().nullable(),
  }).parse(req.body);
  let joinCode;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    joinCode = crypto.randomBytes(5).toString('hex').toUpperCase();
    const [existing] = await pool.execute('SELECT id FROM class_groups WHERE join_code=?', [joinCode]);
    if (!existing.length) break;
    joinCode = null;
  }
  if (!joinCode) throw new HttpError(503, 'Could not create a classroom code. Please retry.');
  const [created] = await pool.execute(
    'INSERT INTO class_groups (teacher_id,name,subject,description,academic_year,join_code) VALUES (?,?,?,?,?,?)',
    [req.user.id, body.name, body.subject, body.description || null, body.academic_year || null, joinCode]);
  res.status(201).json({ classroom: { id: created.insertId, ...body, join_code: joinCode, member_count: 0, pending_count: 0 } });
}));

r.post('/join', requireRole('student'), rateLimit({ windowMs: 15 * 60 * 1000, limit: 15 }), asyncHandler(async (req, res) => {
  const { join_code: code } = z.object({ join_code: z.string().trim().min(6).max(20) }).parse(req.body);
  const [groups] = await pool.execute("SELECT id FROM class_groups WHERE join_code=? AND status='active'", [code.toUpperCase()]);
  if (!groups[0]) throw new HttpError(404, 'No active classroom uses that code.');
  const groupId = groups[0].id;
  const [existing] = await pool.execute('SELECT status FROM group_members WHERE group_id=? AND user_id=?', [groupId, req.user.id]);
  if (existing[0]?.status === 'active') throw new HttpError(409, 'You already belong to this classroom.');
  if (existing[0]?.status === 'pending') throw new HttpError(409, 'Your request is waiting for the teacher.');
  if (existing[0]) {
    await pool.execute("UPDATE group_members SET status='pending', requested_at=NOW(), decided_at=NULL WHERE group_id=? AND user_id=?", [groupId, req.user.id]);
  } else {
    await pool.execute('INSERT INTO group_members (group_id,user_id,status) VALUES (?,? ,\'pending\')', [groupId, req.user.id]);
  }
  res.status(202).json({ message: 'Join request sent. The teacher must approve it before classroom materials are available.' });
}));

async function loadOwnedClassroom(userId, id) {
  const [rows] = await pool.execute("SELECT * FROM class_groups WHERE id=? AND (?='admin' OR teacher_id=?) AND status='active'", [id, userId.role, userId.id]);
  if (!rows[0]) throw new HttpError(404, 'Classroom not found.');
  return rows[0];
}

r.get('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [rows] = await pool.execute(
    `SELECT g.id, g.name, g.subject, g.description, g.academic_year, g.join_code, g.created_at,
            u.name AS teacher_name, u.id AS teacher_id
       FROM class_groups g JOIN users u ON u.id=g.teacher_id WHERE g.id=? AND g.status='active'`, [id]);
  const classroom = rows[0];
  if (!classroom) throw new HttpError(404, 'Classroom not found.');
  const isTeacher = req.user.role === 'teacher' && Number(classroom.teacher_id) === req.user.id;
  const isAdmin=req.user.role==='admin';
  if (!isTeacher&&!isAdmin) {
    const [membership] = await pool.execute("SELECT status FROM group_members WHERE group_id=? AND user_id=?", [id, req.user.id]);
    if (req.user.role !== 'student' || membership[0]?.status !== 'active') throw new HttpError(403, 'You are not an active member of this classroom.');
  }
  let members = [];
  if (isTeacher||isAdmin) {
    [members] = await pool.execute(
      `SELECT u.id, u.name, u.email, m.status, m.requested_at, m.decided_at
         FROM group_members m JOIN users u ON u.id=m.user_id WHERE m.group_id=? ORDER BY FIELD(m.status,'pending','active','rejected'),u.name`, [id]);
  }
  res.json({ classroom: { ...classroom, is_teacher: isTeacher,is_admin:isAdmin }, members });
}));

r.patch('/:id/members/:userId', requireClassroomManager, asyncHandler(async (req, res) => {
  const { status } = z.object({ status: z.enum(['active', 'rejected']) }).parse(req.body);
  const id = Number(req.params.id), userId = Number(req.params.userId);
  await loadOwnedClassroom(req.user, id);
  const [updated] = await pool.execute(
    "UPDATE group_members SET status=?, decided_at=NOW() WHERE group_id=? AND user_id=? AND status IN ('pending','rejected','active')",
    [status, id, userId]);
  if (!updated.affectedRows) throw new HttpError(404, 'Membership request not found.');
  res.json({ ok: true, status });
}));

r.delete('/:id/members/:userId', requireClassroomManager, asyncHandler(async (req, res) => {
  const id = Number(req.params.id), userId = Number(req.params.userId);
  await loadOwnedClassroom(req.user, id);
  const [removed] = await pool.execute('DELETE FROM group_members WHERE group_id=? AND user_id=?', [id, userId]);
  if (!removed.affectedRows) throw new HttpError(404, 'Classroom member not found.');
  res.json({ ok: true });
}));

r.delete('/:id',requireClassroomManager,asyncHandler(async(req,res)=>{
  await loadOwnedClassroom(req.user,Number(req.params.id));
  await pool.execute("UPDATE class_groups SET status='archived' WHERE id=?",[Number(req.params.id)]);
  res.json({ok:true,status:'archived'});
}));

r.delete('/:id/leave', requireRole('student'), asyncHandler(async (req, res) => {
  const [removed] = await pool.execute('DELETE FROM group_members WHERE group_id=? AND user_id=?', [Number(req.params.id), req.user.id]);
  if (!removed.affectedRows) throw new HttpError(404, 'You are not a member of this classroom.');
  res.json({ ok: true });
}));

export default r;
