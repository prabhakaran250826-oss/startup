import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/httpError.js';

const r = Router();

r.get('/', requireAuth, asyncHandler(async (req, res) => {
  const isBusiness = req.user.role === 'business';
  const where = isBusiness ? 'p.business_id=?' : 'p.student_id=?';

  const [payments] = await pool.execute(
    `SELECT p.*, pr.title AS project_title, bp.business_name, su.name AS student_name
       FROM payments p
       JOIN projects pr ON pr.id=p.project_id
       LEFT JOIN business_profiles bp ON bp.user_id=p.business_id
       JOIN users su ON su.id=p.student_id
      WHERE ${where}
      ORDER BY p.created_at DESC`,
    [req.user.id]
  );

  const summary = payments.reduce(
    (acc, p) => {
      const amt = isBusiness ? Number(p.gross_amount) : Number(p.student_amount);
      if (p.status === 'completed') acc.completed += amt;
      else acc.pending += amt;
      acc.platformFee += Number(p.platform_fee);
      acc.gross += Number(p.gross_amount);
      return acc;
    },
    { completed: 0, pending: 0, platformFee: 0, gross: 0 }
  );

  res.json({ payments, summary, splitModel: { studentPercent: 90, platformPercent: 10, isDemo: true } });
}));

export default r;
