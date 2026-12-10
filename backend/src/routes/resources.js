import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';

const r=Router();r.use(requireAuth);
const isHttpUrl=(value)=>{try{return ['http:','https:'].includes(new URL(value).protocol);}catch{return false;}};
const validUrl=z.string().url().max(1000).refine(isHttpUrl,'Resource links must use HTTP or HTTPS.');
const resourceInput=z.object({
  title:z.string().trim().min(2).max(240),description:z.string().trim().max(2000).optional().nullable(),
  category:z.enum(['syllabus','notes','textbook','reference','past_paper','practice','video']),
  subject:z.string().trim().min(1).max(160),academic_level:z.string().trim().max(100).optional().nullable(),
  chapter:z.string().trim().max(200).optional().nullable(),source_name:z.string().trim().min(2).max(160),
  resource_url:validUrl,license_label:z.string().trim().max(160).optional().nullable(),
});

r.get('/',asyncHandler(async(req,res)=>{
  const filters=z.object({q:z.string().trim().max(100).optional(),subject:z.string().trim().max(160).optional(),category:z.enum(['syllabus','notes','textbook','reference','past_paper','practice','video']).optional(),academic_level:z.string().trim().max(100).optional(),bookmarked:z.coerce.boolean().optional()}).parse(req.query);
  const where=['1=1'],params=[];
  if(filters.q){where.push('(r.title LIKE ? OR r.description LIKE ? OR r.chapter LIKE ? OR r.source_name LIKE ?)');for(let i=0;i<4;i++)params.push(`%${filters.q}%`);}
  if(filters.subject){where.push('r.subject=?');params.push(filters.subject);}
  if(filters.category){where.push('r.category=?');params.push(filters.category);}
  if(filters.academic_level){where.push('r.academic_level=?');params.push(filters.academic_level);}
  if(filters.bookmarked){where.push('b.user_id IS NOT NULL');}
  const [resources]=await pool.query(
    `SELECT r.*, (b.user_id IS NOT NULL) AS bookmarked FROM study_resources r
      LEFT JOIN resource_bookmarks b ON b.resource_id=r.id AND b.user_id=?
      WHERE ${where.join(' AND ')} ORDER BY r.subject,r.title LIMIT 200`,[req.user.id,...params]);
  res.json({resources});
}));

r.post('/',requireRole('admin'),asyncHandler(async(req,res)=>{
  const body=resourceInput.parse(req.body);
  const [created]=await pool.execute(
    `INSERT INTO study_resources (title,description,category,subject,academic_level,chapter,source_name,resource_url,license_label,created_by)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,[body.title,body.description||null,body.category,body.subject,body.academic_level||null,body.chapter||null,body.source_name,body.resource_url,body.license_label||null,req.user.id]);
  res.status(201).json({resource:{id:created.insertId,...body,bookmarked:false}});
}));

r.patch('/:id',requireRole('admin'),asyncHandler(async(req,res)=>{
  const body=resourceInput.parse(req.body),id=Number(req.params.id);
  const [updated]=await pool.execute(
    `UPDATE study_resources SET title=?,description=?,category=?,subject=?,academic_level=?,chapter=?,source_name=?,resource_url=?,license_label=? WHERE id=?`,
    [body.title,body.description||null,body.category,body.subject,body.academic_level||null,body.chapter||null,body.source_name,body.resource_url,body.license_label||null,id]);
  if(!updated.affectedRows){const [found]=await pool.execute('SELECT id FROM study_resources WHERE id=?',[id]);if(!found.length)throw new HttpError(404,'Resource not found.');}
  res.json({ok:true});
}));

r.delete('/:id',requireRole('admin'),asyncHandler(async(req,res)=>{
  const [deleted]=await pool.execute('DELETE FROM study_resources WHERE id=?',[Number(req.params.id)]);
  if(!deleted.affectedRows)throw new HttpError(404,'Resource not found.');res.json({ok:true});
}));

r.put('/:id/bookmark',asyncHandler(async(req,res)=>{
  const id=Number(req.params.id),[found]=await pool.execute('SELECT id FROM study_resources WHERE id=?',[id]);
  if(!found.length)throw new HttpError(404,'Resource not found.');
  await pool.execute('INSERT IGNORE INTO resource_bookmarks (user_id,resource_id) VALUES (?,?)',[req.user.id,id]);res.json({ok:true});
}));

r.delete('/:id/bookmark',asyncHandler(async(req,res)=>{
  await pool.execute('DELETE FROM resource_bookmarks WHERE user_id=? AND resource_id=?',[req.user.id,Number(req.params.id)]);res.json({ok:true});
}));

export default r;
