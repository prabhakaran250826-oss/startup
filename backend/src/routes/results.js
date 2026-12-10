import {Router} from 'express';
import {pool} from '../config/db.js';
import {requireAuth} from '../middleware/auth.js';
import {asyncHandler} from '../utils/httpError.js';

const r=Router();r.use(requireAuth);

r.get('/',asyncHandler(async(req,res)=>{
  const userId=req.user.id;
  if(req.user.role==='student'){
    const [formal]=await pool.execute(
      `SELECT f.id AS exam_id,f.title,f.subject,f.starts_at,f.ends_at,g.name AS classroom_name,
              a.status,a.awarded_marks,a.maximum_marks,a.percentage,a.submitted_at,a.finalized_at
         FROM formal_exam_attempts a JOIN formal_exams f ON f.id=a.exam_id JOIN class_groups g ON g.id=f.group_id
        WHERE a.student_id=? ORDER BY f.starts_at DESC`,[userId]);
    const [practice]=await pool.execute(
      `SELECT e.id AS exam_id,e.title,e.exam_mode,e.created_at,er.total_marks,er.maximum_marks,er.percentage,er.evaluation_status
         FROM exams e LEFT JOIN exam_results er ON er.exam_id=e.id WHERE e.user_id=? ORDER BY e.created_at DESC`,[userId]);
    const [assignedLearning]=await pool.execute(
      `SELECT s.id AS session_id,s.title,s.topic,s.starts_at,g.name AS classroom_name,COALESCE(p.status,'not_started') AS status,p.completed_at
         FROM learning_sessions s JOIN class_groups g ON g.id=s.group_id
         JOIN group_members m ON m.group_id=g.id AND m.user_id=? AND m.status='active'
         LEFT JOIN learning_progress p ON p.session_id=s.id AND p.user_id=? WHERE s.status='published' ORDER BY s.starts_at DESC`,[userId,userId]);
    const [personalLearning]=await pool.execute('SELECT id,subject,topic,method,status,created_at FROM personal_learning_sessions WHERE user_id=? ORDER BY created_at DESC',[userId]);
    const [handwrittenPractice]=await pool.execute(
      `SELECT id,title,status,total_pages,total_marks AS awarded_marks,maximum_marks,percentage,created_at
         FROM answer_sheet_submissions WHERE user_id=? ORDER BY created_at DESC`,[userId]);
    res.json({role:'student',formal,practice,handwritten_practice:handwrittenPractice,assigned_learning:assignedLearning,personal_learning:personalLearning});return;
  }
  if(req.user.role==='teacher'){
    const [groups]=await pool.execute(
      `SELECT g.id,g.name,g.subject,g.academic_year,COUNT(DISTINCT m.user_id) AS students,
              COUNT(DISTINCT CASE WHEN a.status='finalized' THEN a.id END) AS finalized_attempts,
              COUNT(DISTINCT CASE WHEN a.status IN ('submitted','review') THEN a.id END) AS awaiting_review,
              AVG(CASE WHEN a.status='finalized' THEN a.percentage END) AS average_percentage
         FROM class_groups g LEFT JOIN group_members m ON m.group_id=g.id AND m.status='active'
         LEFT JOIN formal_exams f ON f.group_id=g.id LEFT JOIN formal_exam_attempts a ON a.exam_id=f.id
        WHERE g.teacher_id=? AND g.status='active' GROUP BY g.id ORDER BY g.name`,[userId]);
    const [formal]=await pool.execute(
      `SELECT f.id AS exam_id,f.title,f.subject,g.name AS classroom_name,f.starts_at,
              a.id AS attempt_id,a.status,a.awarded_marks,a.maximum_marks,a.percentage,u.name AS student_name
         FROM formal_exams f JOIN class_groups g ON g.id=f.group_id
         LEFT JOIN formal_exam_attempts a ON a.exam_id=f.id LEFT JOIN users u ON u.id=a.student_id
        WHERE f.teacher_id=? ORDER BY f.starts_at DESC,u.name`,[userId]);
    res.json({role:'teacher',classrooms:groups,formal});return;
  }
  const [[usage]]=await pool.execute(
    `SELECT COUNT(*) AS requests,COALESCE(SUM(input_tokens),0) AS input_tokens,COALESCE(SUM(output_tokens),0) AS output_tokens,
            SUM(CASE WHEN purpose LIKE '%_error' THEN 1 ELSE 0 END) AS errors
       FROM ai_usage WHERE created_at>=DATE_SUB(NOW(),INTERVAL 30 DAY)`);
  const [byPurpose]=await pool.execute(
    `SELECT purpose,COUNT(*) AS requests,SUM(input_tokens) AS input_tokens,SUM(output_tokens) AS output_tokens
       FROM ai_usage WHERE created_at>=DATE_SUB(NOW(),INTERVAL 30 DAY) GROUP BY purpose ORDER BY requests DESC`);
  const [[users]]=await pool.execute("SELECT SUM(role='student') AS students,SUM(role='teacher') AS teachers,COUNT(*) AS total FROM users");
  res.json({role:'admin',usage,by_purpose:byPurpose,users});
}));

export default r;
