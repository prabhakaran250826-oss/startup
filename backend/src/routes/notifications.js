import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/httpError.js';

const r = Router();

r.get('/', requireAuth, asyncHandler(async (req, res) => {
  const [notifications] = await pool.execute(
    'SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 30',
    [req.user.id]
  );
  res.json({ notifications });
}));

r.post('/read-all', requireAuth, asyncHandler(async (req, res) => {
  await pool.execute('UPDATE notifications SET is_read=TRUE WHERE user_id=?', [req.user.id]);
  res.json({ ok: true });
}));

export default r;
