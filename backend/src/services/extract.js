import fs from 'fs';
import path from 'path';
import mammoth from 'mammoth';
import zlib from 'zlib';

// pdf-parse's index.js runs a debug routine on import; load the library file directly.
async function readPdf(file) {
  const { default: pdfParse } = await import('pdf-parse/lib/pdf-parse.js');
  const pages = [];
  const data = await pdfParse(new Uint8Array(fs.readFileSync(file)), {
    pagerender: async (pageData) => {
      const tc = await pageData.getTextContent();
      let last, text = '';
      for (const it of tc.items) {
        if (last !== undefined && last !== it.transform[5]) text += '\n'; else if (last !== undefined) text += ' ';
        text += it.str; last = it.transform[5];
      }
      pages.push(text);
      return text;
    },
  });
  return pages.length ? pages.map((t, i) => ({ ref: `p.${i + 1}`, text: t })) : [{ ref: null, text: data.text }];
}

async function readDocx(file) {
  const { value } = await mammoth.extractRawText({ path: file });
  return [{ ref: null, text: value }];
}

// Minimal zip reader (central directory + inflate) so PPTX needs no extra dependency.
function readZipEntries(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('This file is not a valid PowerPoint file.');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const lho = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    out.push({ name, method, csize, lho });
    p += 46 + nlen + elen + clen;
  }
  return out.map(e => ({
    name: e.name,
    data: () => {
      const start = e.lho + 30 + buf.readUInt16LE(e.lho + 26) + buf.readUInt16LE(e.lho + 28);
      const raw = buf.subarray(start, start + e.csize);
      return e.method === 0 ? raw : zlib.inflateRawSync(raw);
    },
  }));
}

function readPptx(file) {
  const slides = readZipEntries(fs.readFileSync(file))
    .filter(e => /^ppt\/slides\/slide\d+\.xml$/.test(e.name))
    .sort((a, b) => Number(a.name.match(/\d+/)[0]) - Number(b.name.match(/\d+/)[0]));
  return slides.map((e, i) => {
    const xml = e.data().toString('utf8');
    const text = [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(m => m[1]).join(' ')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
    return { ref: `slide ${i + 1}`, text };
  });
}

export async function extractSections(file, fileType) {
  const t = fileType.toLowerCase();
  if (t === 'pdf') return readPdf(file);
  if (t === 'docx') return readDocx(file);
  if (t === 'pptx') return readPptx(file);
  if (t === 'txt' || t === 'md') return [{ ref: null, text: fs.readFileSync(file, 'utf8') }];
  throw new Error(`Unsupported file type: ${path.extname(file)}`);
}

// Splits sections into ~1200 character chunks on paragraph/sentence boundaries, with a small overlap.
export function chunkSections(sections, size = 1200, overlap = 150) {
  const chunks = [];
  for (const { ref, text } of sections) {
    const clean = (text || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (!clean) continue;
    let i = 0;
    while (i < clean.length) {
      let end = Math.min(i + size, clean.length);
      if (end < clean.length) {
        const slice = clean.slice(i, end);
        const cut = Math.max(slice.lastIndexOf('\n\n'), slice.lastIndexOf('. '), slice.lastIndexOf('\n'));
        if (cut > size * 0.5) end = i + cut + 1;
      }
      const piece = clean.slice(i, end).trim();
      if (piece.length > 20) chunks.push({ ref, text: piece });
      if (end >= clean.length) break;
      i = Math.max(end - overlap, i + 1);
    }
  }
  return chunks;
}
