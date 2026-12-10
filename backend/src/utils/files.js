import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';

export const uploadRoot = path.resolve(env.uploadDir);
export function ensureDir(sub) {
  const d = path.join(uploadRoot, sub);
  fs.mkdirSync(d, { recursive: true });
  return d;
}
// storage keys are always "<folder>/<file>"; basename() blocks path traversal
export function keyToPath(key) {
  const [folder, file] = String(key).split('/');
  return path.join(uploadRoot, path.basename(folder || ''), path.basename(file || ''));
}
export function removeFile(key) {
  if (!key) return;
  try { fs.unlinkSync(keyToPath(key)); } catch { /* already gone */ }
}
