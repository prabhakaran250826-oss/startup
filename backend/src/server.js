import app from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';
try {
  await pool.query('SELECT 1');
  console.log('Database connected successfully.');
} catch (e) {
  console.warn(`⚠️ MySQL connection notice: (${e.code || e.message}). Please update DB_PASSWORD in backend/.env. API running in dev fallback mode.`);
}
console.log(env.geminiKey && !env.geminiKey.startsWith('replace_with')
  ? `Gemini AI ready (${env.aiModel}).`
  : 'AI running in Demo mode (add GEMINI_API_KEY in backend/.env for live Gemini AI).');
app.listen(env.port, () => console.log(`LEARN TO EARN API running on http://localhost:${env.port}`));
