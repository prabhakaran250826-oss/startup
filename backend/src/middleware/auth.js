import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';
import { pool } from '../config/db.js';

export async function requireAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Authentication required'));
  let p;
  try {
    p = jwt.verify(token, env.jwtSecret);
  } catch {
    return next(new HttpError(401, 'Invalid or expired token'));
  }
  try {
    const [users] = await pool.execute(
      'SELECT id, name, email, role, account_status FROM users WHERE id=?',
      [Number(p.sub)]
    );
    const user = users[0];
    if (!user || user.account_status === 'suspended') {
      throw new HttpError(401, 'This account is suspended or no longer available.');
    }
    req.user = { id: Number(user.id), name: user.name, email: user.email, role: user.role };
    next();
  } catch (error) {
    next(error);
  }
}

export const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user?.role) ? next() : next(new HttpError(403, 'Forbidden'));
