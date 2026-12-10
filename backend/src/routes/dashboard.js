import { Router } from 'express';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/httpError.js';

const r = Router();

// GET /api/dashboard/summary
// Returns high-level statistics for the authenticated user
r.get('/summary', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.user.id;

  try {
    const [examRows] = await pool.execute(
      `SELECT 
         COUNT(*) as total_exams,
         SUM(CASE WHEN status = 'evaluated' THEN 1 ELSE 0 END) as evaluated_exams,
         SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as active_exams
       FROM exams WHERE user_id = ?`,
      [userId]
    );

    const [scoreRows] = await pool.execute(
      `SELECT 
         AVG(er.percentage) as avg_score,
         MAX(er.percentage) as top_score
       FROM exam_results er
       JOIN exams e ON er.exam_id = e.id
       WHERE e.user_id = ?`,
      [userId]
    );

    const [docRows] = await pool.execute(
      `SELECT COUNT(*) as total_documents FROM documents WHERE user_id = ?`,
      [userId]
    );

    const [questionRows] = await pool.execute(
      `SELECT 
         COUNT(*) as total_questions,
         SUM(CASE WHEN question_type = '2' THEN 1 ELSE 0 END) as q2_count,
         SUM(CASE WHEN question_type = '13' THEN 1 ELSE 0 END) as q13_count,
         SUM(CASE WHEN question_type = '16' THEN 1 ELSE 0 END) as q16_count
       FROM questions WHERE user_id = ?`,
      [userId]
    );

    const [usageRows] = await pool.execute(
      `SELECT COALESCE(SUM(input_tokens + output_tokens), 0) as tokens_used_today,
              COUNT(*) as requests_today
       FROM ai_usage
       WHERE user_id = ? AND DATE(created_at) = CURDATE()`,
      [userId]
    );

    const totalExams = Number(examRows[0]?.total_exams || 0);
    const evaluatedExams = Number(examRows[0]?.evaluated_exams || 0);
    const avgScore = scoreRows[0]?.avg_score ? Number(scoreRows[0].avg_score).toFixed(1) : null;
    const topScore = scoreRows[0]?.top_score ? Number(scoreRows[0].top_score).toFixed(1) : null;
    const totalDocs = Number(docRows[0]?.total_documents || 0);
    const totalQuestions = Number(questionRows[0]?.total_questions || 0);
    const requestsToday = Number(usageRows[0]?.requests_today || 0);

    // Calculate readiness score
    const readiness = evaluatedExams > 0 && avgScore ? Math.min(100, Math.round(Number(avgScore))) : 0;

    res.json({
      metrics: {
        totalExams,
        evaluatedExams,
        activeExams: Number(examRows[0]?.active_exams || 0),
        averageScore: avgScore !== null ? Number(avgScore) : 0,
        topScore: topScore !== null ? Number(topScore) : 0,
        totalDocuments: totalDocs,
        totalQuestions,
        questionBreakdown: {
          partA_2m: Number(questionRows[0]?.q2_count || 0),
          partB_13m: Number(questionRows[0]?.q13_count || 0),
          partC_16m: Number(questionRows[0]?.q16_count || 0),
        },
        aiQuota: {
          usedToday: requestsToday,
          dailyLimit: env.aiDailyLimit,
          remaining: Math.max(0, env.aiDailyLimit - requestsToday),
        },
        readinessScore: readiness,
      }
    });
  } catch (err) {
    console.error('Dashboard summary error:', err.message);
    res.status(500).json({ error: 'We could not load your dashboard right now. Please try again.' });
  }
}));

// GET /api/dashboard/recent-exams
r.get('/recent-exams', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.user.id;

  try {
    const [rows] = await pool.execute(
      `SELECT 
         e.id, 
         e.title, 
         e.exam_mode, 
         e.duration_minutes, 
         e.status, 
         e.created_at,
         er.total_marks, 
         er.maximum_marks, 
         er.percentage,
         (SELECT COUNT(*) FROM exam_questions eq WHERE eq.exam_id = e.id) as question_count
       FROM exams e
       LEFT JOIN exam_results er ON er.exam_id = e.id
       WHERE e.user_id = ?
       ORDER BY e.created_at DESC
       LIMIT 6`,
      [userId]
    );

    return res.json({ exams: rows });
  } catch (err) {
    console.error('Recent exams error:', err.message);
    res.status(500).json({ error: 'We could not load your exams right now.' });
  }
}));

// GET /api/dashboard/subjects
r.get('/subjects', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.user.id;

  try {
    const [rows] = await pool.execute(
      `SELECT 
         s.id,
         s.name,
         s.course_code,
         s.semester,
         COUNT(DISTINCT d.id) as document_count,
         COUNT(DISTINCT q.id) as question_count
       FROM subjects s
       LEFT JOIN documents d ON d.subject_id = s.id
       LEFT JOIN questions q ON q.subject_id = s.id
       WHERE s.user_id = ?
       GROUP BY s.id
       ORDER BY s.name ASC`,
      [userId]
    );

    return res.json({ subjects: rows });
  } catch (err) {
    console.error('Dashboard subjects error:', err.message);
    res.status(500).json({ error: 'We could not load your subjects right now.' });
  }
}));

// GET /api/dashboard/recent-activity
// Built from the user's real exams (no sample data)
r.get('/recent-activity', requireAuth, asyncHandler(async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT e.id, e.title, e.status, e.created_at, er.percentage
       FROM exams e
       LEFT JOIN exam_results er ON er.exam_id = e.id
       WHERE e.user_id = ?
       ORDER BY e.created_at DESC
       LIMIT 5`,
      [req.user.id]
    );

    const activities = rows.map((e) => ({
      id: `exam-${e.id}`,
      type: e.status === 'evaluated' ? 'evaluation_complete' : 'exam_started',
      title: e.status === 'evaluated' ? 'Exam checked by AI' : 'Exam started',
      subtitle: e.status === 'evaluated' && e.percentage !== null
        ? `${e.title} - you scored ${Number(e.percentage).toFixed(0)}%`
        : e.title,
      timestamp: new Date(e.created_at).toLocaleDateString(),
      badge: e.status === 'evaluated' ? 'Done' : 'In progress',
      badgeColor: e.status === 'evaluated' ? 'emerald' : 'amber',
    }));

    res.json({ activities });
  } catch (err) {
    console.error('Recent activity error:', err.message);
    res.status(500).json({ error: 'We could not load your activity right now.' });
  }
}));

export default r;
