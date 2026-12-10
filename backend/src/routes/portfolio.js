import { Router } from 'express';
import { pool } from '../config/db.js';
import { HttpError, asyncHandler, asJson } from '../utils/httpError.js';

const r = Router();

r.get('/:studentId', asyncHandler(async (req, res) => {
  const studentId = Number(req.params.studentId);
  const [[student]] = await pool.execute(
    `SELECT u.id, u.name, u.created_at, sp.college_name, sp.department, sp.year_of_study, sp.bio,
            sp.skills_json, sp.interests_json, sp.career_goal, sp.verification_status
       FROM users u
       JOIN student_profiles sp ON sp.user_id=u.id
      WHERE u.id=? AND u.role='student' AND u.account_status='active'`,
    [studentId]
  );
  if (!student) throw new HttpError(404, 'Student portfolio not found.');

  const [certificates] = await pool.execute(
    `SELECT c.id, c.title, c.category, e.certificate_code, e.completed_at
       FROM enrollments e
       JOIN courses c ON c.id=e.course_id
      WHERE e.user_id=? AND e.status='completed'
      ORDER BY e.completed_at DESC`,
    [studentId]
  );

  const [assessments] = await pool.execute(
    `SELECT ar.id, sa.title, sa.skill_name, ar.score, ar.badge_name, ar.taken_at
       FROM assessment_results ar
       JOIN skill_assessments sa ON sa.id=ar.assessment_id
      WHERE ar.user_id=? AND ar.passed=TRUE
      ORDER BY ar.taken_at DESC`,
    [studentId]
  );

  const [practicalSubmissions] = await pool.execute(
    `SELECT ps.id, pm.title, pm.category, pm.level, ps.submission_url, ps.status, ps.submitted_at
       FROM practical_submissions ps
       JOIN practical_modules pm ON pm.id=ps.module_id
      WHERE ps.user_id=?
      ORDER BY ps.submitted_at DESC`,
    [studentId]
  );

  const [completedProjects] = await pool.execute(
    `SELECT p.id, p.title, p.category, p.description, p.budget, bp.business_name,
            ps.deliverable_url, ps.notes AS submission_notes, r.rating, r.comment AS client_review
       FROM projects p
       LEFT JOIN business_profiles bp ON bp.user_id=p.business_id
       LEFT JOIN project_submissions ps ON ps.project_id=p.id AND ps.student_id=p.assigned_student_id
       LEFT JOIN reviews r ON r.project_id=p.id
      WHERE p.assigned_student_id=? AND p.status='completed'
      ORDER BY p.updated_at DESC`,
    [studentId]
  );

  res.json({
    portfolio: {
      student: {
        ...student,
        skills: asJson(student.skills_json, []),
        interests: asJson(student.interests_json, []),
      },
      verifiedBadges: [...new Set(assessments.map((a) => a.badge_name).filter(Boolean))],
      certificates,
      assessments,
      practicalSubmissions,
      completedProjects,
    },
  });
}));

export default r;
