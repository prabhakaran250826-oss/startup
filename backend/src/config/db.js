import mysql from 'mysql2/promise';
import { env } from './env.js';
export const pool = mysql.createPool({ ...env.db, waitForConnections: true, connectionLimit: 10 });
export async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try { await conn.beginTransaction(); const r = await fn(conn); await conn.commit(); return r; }
  catch (e) { await conn.rollback(); throw e; }
  finally { conn.release(); }
}
