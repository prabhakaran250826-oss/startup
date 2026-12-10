import {Router} from 'express';
import {z} from 'zod';
import {pool} from '../config/db.js';
import {requireAuth,requireRole} from '../middleware/auth.js';
import {HttpError,asyncHandler} from '../utils/httpError.js';

const r=Router();r.use(requireAuth);

r.get('/',asyncHandler(async(req,res)=>{
  let sessions=[];
  if(req.user.role==='student'){
    [sessions]=await pool.execute(
      `SELECT f.id,f.creator_id,f.group_id,f.title,f.starts_at,f.duration_minutes,f.status,g.name AS classroom_name,
              p.status AS participant_status,p.started_at AS joined_at,
              (SELECT COUNT(*) FROM focus_participants x WHERE x.focus_session_id=f.id AND x.status='completed') AS completed_count
         FROM focus_sessions f LEFT JOIN class_groups g ON g.id=f.group_id
         LEFT JOIN focus_participants p ON p.focus_session_id=f.id AND p.user_id=?
        WHERE f.status='open' AND (f.creator_id=? OR p.user_id IS NOT NULL OR f.group_id IN
          (SELECT group_id FROM group_members WHERE user_id=? AND status='active')) ORDER BY f.starts_at DESC`,[req.user.id,req.user.id,req.user.id]);
  }else if(req.user.role==='teacher'){
    [sessions]=await pool.execute(
      `SELECT f.id,f.group_id,f.title,f.starts_at,f.duration_minutes,f.status,g.name AS classroom_name,
              (SELECT COUNT(*) FROM focus_participants p WHERE p.focus_session_id=f.id) AS participant_count
         FROM focus_sessions f LEFT JOIN class_groups g ON g.id=f.group_id WHERE f.creator_id=? ORDER BY f.starts_at DESC`,[req.user.id]);
  }
  res.json({sessions});
}));

r.post('/',requireRole('student'),asyncHandler(async(req,res)=>{
  const body=z.object({title:z.string().trim().min(2).max(200),duration_minutes:z.coerce.number().int().min(1).max(180)}).parse(req.body);
  const [created]=await pool.execute('INSERT INTO focus_sessions (creator_id,title,starts_at,duration_minutes) VALUES (?,?,NOW(),?)',[req.user.id,body.title,body.duration_minutes]);
  await pool.execute('INSERT INTO focus_participants (focus_session_id,user_id) VALUES (?,?)',[created.insertId,req.user.id]);
  res.status(201).json({session:{id:created.insertId,...body,started_at:new Date().toISOString(),joined_at:new Date().toISOString(),participant_status:'active'}});
}));

r.post('/scheduled',requireRole('teacher'),asyncHandler(async(req,res)=>{
  const body=z.object({group_id:z.coerce.number().int().positive(),title:z.string().trim().min(2).max(200),starts_at:z.string().datetime(),duration_minutes:z.coerce.number().int().min(1).max(180)}).parse(req.body);
  const [groups]=await pool.execute("SELECT id FROM class_groups WHERE id=? AND teacher_id=? AND status='active'",[body.group_id,req.user.id]);
  if(!groups[0])throw new HttpError(404,'Classroom not found.');
  if(new Date(body.starts_at).getTime()<=Date.now())throw new HttpError(400,'Choose a future start time for a classroom focus session.');
  const [created]=await pool.execute('INSERT INTO focus_sessions (creator_id,group_id,title,starts_at,duration_minutes) VALUES (?,?,?,?,?)',[req.user.id,body.group_id,body.title,new Date(body.starts_at),body.duration_minutes]);
  res.status(201).json({id:created.insertId});
}));

r.post('/:id/join',requireRole('student'),asyncHandler(async(req,res)=>{
  const id=Number(req.params.id);
  const [rows]=await pool.execute(
    `SELECT f.* FROM focus_sessions f LEFT JOIN group_members m ON m.group_id=f.group_id AND m.user_id=? AND m.status='active'
      WHERE f.id=? AND f.status='open' AND (f.creator_id=? OR m.id IS NOT NULL)`,[req.user.id,id,req.user.id]);
  if(!rows[0])throw new HttpError(404,'Focus session not found for your account.');
  if(Date.now()<new Date(rows[0].starts_at).getTime())throw new HttpError(409,'This focus session has not started yet.');
  if(Date.now()>=new Date(rows[0].starts_at).getTime()+Number(rows[0].duration_minutes)*60000)throw new HttpError(409,'This focus session has ended.');
  const [[existing]]=await pool.execute('SELECT id,status FROM focus_participants WHERE focus_session_id=? AND user_id=?',[id,req.user.id]);
  if(existing?.status==='completed')throw new HttpError(409,'You have already completed this focus session.');
  if(!existing)await pool.execute('INSERT INTO focus_participants (focus_session_id,user_id) VALUES (?,?)',[id,req.user.id]);
  const [[participant]]=await pool.execute('SELECT started_at,status FROM focus_participants WHERE focus_session_id=? AND user_id=?',[id,req.user.id]);
  res.json({ok:true,session:{id,title:rows[0].title,starts_at:rows[0].starts_at,duration_minutes:rows[0].duration_minutes,joined_at:participant.started_at,participant_status:participant.status}});
}));

r.post('/:id/complete',requireRole('student'),asyncHandler(async(req,res)=>{
  const [updated]=await pool.execute("UPDATE focus_participants SET status='completed',completed_at=NOW() WHERE focus_session_id=? AND user_id=?",[Number(req.params.id),req.user.id]);
  if(!updated.affectedRows)throw new HttpError(404,'Focus session not found.');res.json({ok:true});
}));

r.get('/:id/participants',requireRole('teacher'),asyncHandler(async(req,res)=>{
  const [sessions]=await pool.execute('SELECT id FROM focus_sessions WHERE id=? AND creator_id=?',[Number(req.params.id),req.user.id]);
  if(!sessions[0])throw new HttpError(404,'Focus session not found.');
  const [participants]=await pool.execute('SELECT u.id,u.name,p.status,p.started_at,p.completed_at FROM focus_participants p JOIN users u ON u.id=p.user_id WHERE p.focus_session_id=? ORDER BY u.name',[Number(req.params.id)]);
  res.json({participants});
}));

export default r;
