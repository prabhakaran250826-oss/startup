import { Router } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import path from 'path';
import { z } from 'zod';
import { pool, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';
import { ensureDir, keyToPath, removeFile } from '../utils/files.js';
import { extractSections, chunkSections } from '../services/extract.js';

const r = Router();
const ALLOWED = ['pdf', 'docx', 'pptx', 'txt'];

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ensureDir('documents')),
    filename: (_req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: env.maxFileMb * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).slice(1).toLowerCase();
    if (!ALLOWED.includes(ext)) return cb(new HttpError(400, 'Please upload a PDF, Word (.docx), PowerPoint (.pptx) or text file.'));
    cb(null, true);
  },
});

// Reads the file, splits it into chunks and stores them. Updates the document status.
async function processDocument(doc) {
  await pool.execute("UPDATE documents SET processing_status='processing', error_message=NULL WHERE id=?", [doc.id]);
  try {
    const sections = await extractSections(keyToPath(doc.storage_key), doc.file_type);
    const chunks = chunkSections(sections);
    if (!chunks.length) throw new Error('We could not find any readable text in this file. If it is a scanned PDF, please upload a text-based copy.');
    await withTransaction(async (conn) => {
      await conn.execute('DELETE FROM document_chunks WHERE document_id=?', [doc.id]);
      for (let i = 0; i < chunks.length; i += 100) {
        const batch = chunks.slice(i, i + 100);
        await conn.query('INSERT INTO document_chunks (document_id, chunk_index, page_ref, chunk_text) VALUES ?',
          [batch.map((c, j) => [doc.id, i + j, c.ref, c.text])]);
      }
      await conn.execute("UPDATE documents SET processing_status='ready' WHERE id=?", [doc.id]);
    });
    return { status: 'ready', chunks: chunks.length };
  } catch (e) {
    const msg = String(e.message || 'Could not read this file').slice(0, 250);
    await pool.execute("UPDATE documents SET processing_status='failed', error_message=? WHERE id=?", [msg, doc.id]);
    return { status: 'failed', error: msg };
  }
}

const listQuery = z.object({ subject_id: z.coerce.number().int().positive().optional() });

// GET /api/documents
r.get('/', requireAuth, asyncHandler(async (req, res) => {
  const { subject_id } = listQuery.parse(req.query);
  const params = [req.user.id];
  let where = 'd.user_id = ?';
  if (subject_id) { where += ' AND d.subject_id = ?'; params.push(subject_id); }
  const [rows] = await pool.execute(
    `SELECT d.id, d.title, d.unit, d.original_filename, d.file_type, d.file_size, d.processing_status,
            d.error_message, d.created_at, d.subject_id, s.name AS subject_name,
            (SELECT COUNT(*) FROM document_chunks c WHERE c.document_id = d.id) AS chunk_count,
            (SELECT COUNT(*) FROM questions q WHERE q.document_id = d.id) AS question_count
       FROM documents d LEFT JOIN subjects s ON s.id = d.subject_id
      WHERE ${where} ORDER BY d.created_at DESC`, params);
  res.json({ documents: rows });
}));

// POST /api/documents  (multipart: file, title?, subject_id?, unit?)
r.post('/', requireAuth, upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Please choose a file to upload.');
  const body = z.object({
    title: z.string().trim().max(255).optional(),
    unit: z.string().trim().max(80).optional(),
    subject_id: z.coerce.number().int().positive().optional().or(z.literal('').transform(() => undefined)),
  }).parse(req.body);

  try {
    if (body.subject_id) {
      const [s] = await pool.execute('SELECT id FROM subjects WHERE id=? AND user_id=?', [body.subject_id, req.user.id]);
      if (!s.length) throw new HttpError(404, 'Subject not found');
    }
    const ext = path.extname(req.file.originalname).slice(1).toLowerCase();
    const title = body.title || path.basename(req.file.originalname, path.extname(req.file.originalname));
    const storage_key = `documents/${req.file.filename}`;
    const [ins] = await pool.execute(
      `INSERT INTO documents (user_id, subject_id, title, unit, original_filename, storage_key, file_type, file_size)
       VALUES (?,?,?,?,?,?,?,?)`,
      [req.user.id, body.subject_id || null, title, body.unit || null, req.file.originalname.slice(0, 255), storage_key, ext, req.file.size]);
    const doc = { id: ins.insertId, storage_key, file_type: ext };
    const result = await processDocument(doc);
    res.status(201).json({ document: { id: doc.id, title, processing_status: result.status, error_message: result.error || null, chunk_count: result.chunks || 0 } });
  } catch (e) {
    removeFile(`documents/${req.file.filename}`);
    throw e;
  }
}));

async function ownDoc(req) {
  const [rows] = await pool.execute('SELECT * FROM documents WHERE id=? AND user_id=?', [Number(req.params.id), req.user.id]);
  if (!rows[0]) throw new HttpError(404, 'Document not found');
  return rows[0];
}

// GET /api/documents/:id  (with a short preview of the extracted text)
r.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  const doc = await ownDoc(req);
  const [chunks] = await pool.execute(
    'SELECT chunk_index, page_ref, chunk_text FROM document_chunks WHERE document_id=? ORDER BY chunk_index LIMIT 5', [doc.id]);
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM document_chunks WHERE document_id=?', [doc.id]);
  delete doc.storage_key;
  res.json({ document: { ...doc, chunk_count: Number(n) }, preview: chunks });
}));

// PATCH /api/documents/:id  (rename / change subject or unit)
r.patch('/:id', requireAuth, asyncHandler(async (req, res) => {
  const doc = await ownDoc(req);
  const b = z.object({
    title: z.string().trim().min(1).max(255).optional(),
    unit: z.string().trim().max(80).nullable().optional(),
    subject_id: z.coerce.number().int().positive().nullable().optional(),
  }).parse(req.body);
  await pool.execute('UPDATE documents SET title=?, unit=?, subject_id=? WHERE id=?',
    [b.title ?? doc.title, b.unit === undefined ? doc.unit : b.unit, b.subject_id === undefined ? doc.subject_id : b.subject_id, doc.id]);
  res.json({ ok: true });
}));

// POST /api/documents/:id/reprocess
r.post('/:id/reprocess', requireAuth, asyncHandler(async (req, res) => {
  const doc = await ownDoc(req);
  const result = await processDocument(doc);
  res.json({ result });
}));

// DELETE /api/documents/:id
r.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const doc = await ownDoc(req);
  await pool.execute('DELETE FROM documents WHERE id=?', [doc.id]);
  removeFile(doc.storage_key);
  res.json({ ok: true });
}));

export default r;
