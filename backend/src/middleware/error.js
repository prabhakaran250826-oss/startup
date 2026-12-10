import { ZodError } from 'zod';
export function notFound(_req, res) { res.status(404).json({ error: 'Not found' }); }
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError)
    return res.status(400).json({ error: 'Validation failed', details: err.issues.map(i => ({ path: i.path.join('.'), message: i.message })) });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File too large' });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Internal server error' : err.message });
}
