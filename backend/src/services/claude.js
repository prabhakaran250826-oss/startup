import { env } from '../config/env.js';
import { pool } from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { parseJson } from './json.js';

export { parseJson };

export async function assertQuota(userId) {
  const [rows] = await pool.execute(
    'SELECT COUNT(*) AS n FROM ai_usage WHERE user_id = ? AND DATE(created_at) = CURDATE()', [userId]);
  if (Number(rows[0].n) >= env.aiDailyLimit)
    throw new HttpError(429, 'You have used all your AI requests for today. Please try again tomorrow.');
}

async function logUsage(userId, purpose, usage) {
  await pool.execute('INSERT INTO ai_usage (user_id, purpose, input_tokens, output_tokens) VALUES (?,?,?,?)',
    [userId, purpose, usage?.input_tokens || 0, usage?.output_tokens || 0]);
}

function toClaudeContent(parts = [], prompt) {
  const content = [];
  for (const part of parts) {
    if (part.inlineData) {
      const { mimeType, data } = part.inlineData;
      if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(mimeType))
        throw new HttpError(400, 'Claude image input supports JPEG, PNG, GIF, or WebP files.');
      content.push({ type: 'image', source: { type: 'base64', media_type: mimeType, data } });
    } else if (part.text) content.push({ type: 'text', text: part.text });
  }
  content.push({ type: 'text', text: prompt });
  return content;
}

export async function askClaudeJson({ userId, purpose, system, prompt, parts, maxTokens = 4000 }) {
  await assertQuota(userId);
  if (!env.anthropicKey || env.anthropicKey.startsWith('replace_with'))
    throw new HttpError(503, 'Claude is not configured. Add ANTHROPIC_API_KEY to backend/.env and restart the server.');

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: AbortSignal.timeout(env.aiTimeout),
      headers: {
        'content-type': 'application/json',
        'x-api-key': env.anthropicKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: env.claudeModel,
        max_tokens: maxTokens,
        temperature: 0.2,
        system: `${system}\n\nReturn valid JSON only, with no markdown fences or text outside the JSON object.`,
        messages: [{ role: 'user', content: toClaudeContent(parts, prompt) }],
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const reason = payload.error?.message || response.statusText || 'Unknown Anthropic API error';
      console.error('Claude API error:', response.status, payload.error?.type || '', reason);
      try { await logUsage(userId, `${purpose}_error`, {}); }
      catch (logError) { console.error('Claude error usage log failed:', logError.message); }
      throw new HttpError(502, 'Claude could not answer this request. Check the backend log for the provider error.');
    }
    const text = (payload.content || []).filter((block) => block.type === 'text').map((block) => block.text).join('\n');
    const usage = payload.usage || {};
    await logUsage(userId, purpose, { input_tokens: usage.input_tokens, output_tokens: usage.output_tokens });
    try { return parseJson(text); }
    catch { throw new HttpError(502, 'Claude returned an answer we could not read. Please try again.'); }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Claude request error:', error.message);
    try { await logUsage(userId, `${purpose}_error`, {}); }
    catch (logError) { console.error('Claude error usage log failed:', logError.message); }
    throw new HttpError(502, 'Claude could not answer this request. Check the backend log for the provider error.');
  }
}
