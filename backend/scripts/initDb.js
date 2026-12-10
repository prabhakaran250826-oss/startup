import fs from 'fs';
import path from 'path';
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';

const conn = await mysql.createConnection({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  ...(env.db.ssl ? { ssl: env.db.ssl } : {}),
  multipleStatements: true,
});

await conn.query(`CREATE DATABASE IF NOT EXISTS \`${env.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
await conn.query(`USE \`${env.db.database}\``);
await conn.query(fs.readFileSync(path.resolve('db/schema.sql'), 'utf8'));

console.log(`LEARN TO EARN schema initialized in database "${env.db.database}".`);
await conn.end();
