// Pulls the first JSON object/array out of a model reply (including fenced JSON).
export function parseJson(text) {
  const clean = text.replace(/```json|```/gi, '').trim();
  const start = clean.search(/[\[{]/);
  if (start === -1) throw new Error('No JSON found');
  const open = clean[start];
  const end = clean.lastIndexOf(open === '{' ? '}' : ']');
  return JSON.parse(clean.slice(start, end + 1));
}
