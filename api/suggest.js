import crypto from 'node:crypto';
import { SYSTEM_PROMPT, buildUserText, TONES } from '../prompt.js';

const API_URL = 'https://api.deepseek.com/chat/completions';
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB request cap
const MAX_IMAGE_CHARS = 1_400_000; // ~1 MB of JPEG once base64-encoded
const MAX_TEXT_CHARS = 8000;
const MAX_CONTEXT_CHARS = 500;
const MAX_TOKENS = 400;
const ATTEMPT_TIMEOUT_MS = 15000;

// Best-effort limiters. State lives in one serverless instance's memory, so these
// are speed bumps, not guarantees; the hard spending cap is the prepaid DeepSeek
// balance (see README).
//  - per-IP/hour: counts EVERY request, so password guessing gets throttled.
//  - daily budget: counts only authenticated requests (the ones that cost money).
//    Wrong-passcode traffic can't use it up, so strangers can't lock you out.
const envInt = (name, dflt) => {
  const n = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : dflt;
};
const WINDOW_MS = 60 * 60 * 1000;
const DAY_MS = 24 * WINDOW_MS;
const hits = new Map();
let paid = [];

export function _resetRateLimit() {
  hits.clear();
  paid = [];
}

function rateLimited(ip, now = Date.now()) {
  const limit = envInt('RATE_LIMIT_PER_HOUR', 30);
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limit) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  }
  return false;
}

// Returns true if the daily budget is spent; otherwise records this request.
function dailyBudgetSpent(now = Date.now()) {
  paid = paid.filter((t) => now - t < DAY_MS);
  if (paid.length >= envInt('DAILY_LIMIT', 150)) return true;
  paid.push(now);
  return false;
}

function clientIp(req) {
  const h = req.headers || {};
  const raw = h['x-vercel-forwarded-for'] || h['x-forwarded-for'] || h['x-real-ip'] || '';
  return String(raw).split(',')[0].trim() || 'unknown';
}

function passcodeOk(given, expected) {
  const a = crypto.createHash('sha256').update(String(given ?? '')).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

function validate(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const { read, replies, tip } = obj;
  if (typeof read !== 'string' || !read.trim()) return null;
  if (typeof tip !== 'string' || !tip.trim()) return null;
  if (!Array.isArray(replies)) return null;
  const out = [];
  // The model sometimes adds a 4th (or an empty placeholder) reply. Keep the
  // first 3 usable ones; fewer than 3 usable is a bad answer and gets retried.
  for (const r of replies) {
    if (!r || typeof r.text !== 'string' || !r.text.trim()) continue;
    out.push({ label: typeof r.label === 'string' && r.label.trim() ? r.label.trim() : 'Option', text: r.text.trim() });
    if (out.length === 3) break;
  }
  if (out.length !== 3) return null;
  return { read: read.trim(), replies: out, tip: tip.trim() };
}

function parseModelJson(content) {
  if (typeof content !== 'string') return null;
  let s = content.trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return validate(JSON.parse(s));
  } catch {
    const i = s.indexOf('{');
    const j = s.lastIndexOf('}');
    if (i >= 0 && j > i) {
      try {
        return validate(JSON.parse(s.slice(i, j + 1)));
      } catch {
        return null;
      }
    }
    return null;
  }
}

// Shortcuts' Base64 Encode can leave line breaks in, and the data-URL label may
// not match the real bytes. Clean both so the model gets a valid image.
export function normalizeImage(dataUrl) {
  const m = /^data:image\/[a-z+.-]+;base64,([\s\S]*)$/i.exec(dataUrl);
  if (!m) return { error: 'Image must be a base64 data URL (jpeg, png or webp).' };
  const b64 = m[1].replace(/\s+/g, '');
  if (!b64) return { error: 'The request had no screenshot data. In the Shortcut, the Base64 Encode step is producing nothing: check Take Screenshot, Resize Image, Convert Image and Base64 Encode feed into each other.' };
  if (/[^A-Za-z0-9+/=]/.test(b64)) return { error: 'The screenshot data is not valid base64. In the Shortcut, set Base64 Encode > Line Breaks to None.' };
  const head = Buffer.from(b64.slice(0, 64), 'base64');
  let mime = null;
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) mime = 'jpeg';
  else if (head.subarray(0, 4).toString('hex') === '89504e47') mime = 'png';
  else if (head.subarray(0, 4).toString() === 'RIFF' && head.subarray(8, 12).toString() === 'WEBP') mime = 'webp';
  else if (head.subarray(4, 8).toString() === 'ftyp') return { error: 'The screenshot is HEIC. In the Shortcut, set Convert Image to JPEG.' };
  if (!mime) return { error: 'Could not recognise the image format. In the Shortcut, set Convert Image to JPEG.' };
  return { url: `data:image/${mime};base64,${b64}` };
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const IMAGE_REJECT_RE = /image|vision|multimodal|multi-modal|image_url|unsupported.*content|content.*type/i;

async function callModel({ apiKey, model, userContent }) {
  let res;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userContent },
        ],
        response_format: { type: 'json_object' },
        // Reasoning is on by default and eats the whole max_tokens budget (empty
        // answer, finish_reason=length) and adds seconds. We want a fast direct reply.
        thinking: { type: 'disabled' },
        max_tokens: MAX_TOKENS,
        temperature: 0.8,
        stream: false,
      }),
      signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
    });
  } catch (e) {
    throw new HttpError(504, 'The model took too long or could not be reached. Try again.');
  }
  if (!res.ok) {
    let detail = '';
    try {
      detail = (await res.text()).slice(0, 500);
    } catch {}
    console.log(JSON.stringify({ at: 'upstream', status: res.status, detail: detail.replace(/data:image[^"\s]*/g, '[img]').slice(0, 300) }));
    const hasImage = Array.isArray(userContent) && userContent.some((p) => p.type === 'image_url');
    if (hasImage && (res.status === 400 || res.status === 415 || res.status === 422)) {
      if (/decode|corrupt|invalid.*(image|base64)|base64|too small|too large|dimension|resolution|size/i.test(detail)) {
        throw new HttpError(422, 'The model could not read that screenshot. Try again, or paste the conversation text instead.');
      }
      if (IMAGE_REJECT_RE.test(detail)) {
        throw new HttpError(422, 'The model does not accept images. Paste the conversation text instead.');
      }
    }
    if (res.status === 401 || res.status === 403) throw new HttpError(502, 'DeepSeek rejected the API key. Check DEEPSEEK_API_KEY.');
    if (res.status === 402) throw new HttpError(502, 'DeepSeek account has no balance or hit its spending limit.');
    if (res.status === 429) throw new HttpError(502, 'DeepSeek is rate limiting requests. Try again shortly.');
    throw new HttpError(502, `Model error (${res.status}). Try again.`);
  }
  let data;
  try {
    data = await res.json();
  } catch {
    return null;
  }
  // Token usage per call, so real cost can be read from the logs (no content).
  if (data?.usage) console.log(JSON.stringify({ at: 'usage', in: data.usage.prompt_tokens, out: data.usage.completion_tokens, cached: data.usage.prompt_cache_hit_tokens, image: Array.isArray(userContent) }));
  return parseModelJson(data?.choices?.[0]?.message?.content);
}

// Core logic, also used by eval/run.js. Retries once on unparseable output.
export async function generate({ apiKey, model, image, text, context, tone, avoid }) {
  const userText = buildUserText({ text, context, tone, avoid });
  const userContent = image
    ? [
        { type: 'text', text: userText },
        { type: 'image_url', image_url: { url: image } },
      ]
    : userText;
  for (let attempt = 0; attempt < 2; attempt++) {
    const parsed = await callModel({ apiKey, model, userContent });
    if (parsed) return parsed;
  }
  throw new HttpError(502, 'The model returned an unreadable answer twice. Try again.');
}

// One line per request so Vercel's runtime logs show what the server saw.
// Never logs message text, images or the passcode.
let reqInfo = { bytes: 0, started: 0 };
// Raw upload path (iOS Shortcut "Request Body: File"): the image bytes are the
// request body; passcode comes from the X-Passcode header, options from the query.
async function readRaw(req, max) {
  const chunks = [];
  let n = 0;
  for await (const c of req) {
    n += c.length;
    if (n > max) throw new HttpError(413, 'Request too large (2 MB max).');
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

function send(res, status, body) {
  console.log(JSON.stringify({ at: 'suggest', status, bytes: reqInfo.bytes, ms: Date.now() - reqInfo.started, error: body?.error }));
  res.status(status).json(body);
}

export default async function handler(req, res) {
  reqInfo = { bytes: Number(req.headers?.['content-length'] || 0), started: Date.now() };
  res.setHeader?.('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    return send(res, 405, { error: 'Use POST.' });
  }

  const declared = Number(req.headers?.['content-length'] || 0);
  if (declared > MAX_BODY_BYTES) return send(res, 413, { error: 'Request too large (2 MB max).' });

  if (rateLimited(clientIp(req))) return send(res, 429, { error: 'Too many requests. Try again later.' });

  const contentType = String(req.headers?.['content-type'] || '').toLowerCase();
  const isRaw = contentType.startsWith('image/') || contentType.startsWith('application/octet-stream');
  let body;
  if (isRaw) {
    // Don't touch req.body here: reading the stream ourselves keeps it intact.
    let buf;
    try {
      buf = await readRaw(req, MAX_BODY_BYTES);
    } catch (e) {
      return send(res, e.status || 400, { error: e.message });
    }
    // First bytes (file magic) + content type: enough to diagnose a wrong upload, no user content.
    console.log(JSON.stringify({ at: 'raw', ct: contentType, bytes: buf.length, head: buf.subarray(0, 12).toString('hex'), headText: buf.length < 40 ? buf.toString('latin1').replace(/[^\x20-\x7e]/g, '.') : undefined }));
    const q = new URL(req.url || '/', 'http://localhost').searchParams;
    body = {
      image: 'data:image/jpeg;base64,' + buf.toString('base64'),
      passcode: req.headers?.['x-passcode'],
      tone: q.get('tone') ?? undefined,
      format: q.get('format') ?? undefined,
      context: q.get('context') ?? undefined,
      avoid: q.getAll('avoid'),
    };
  } else {
    body = req.body;
    if (typeof body === 'string') {
      if (body.length > MAX_BODY_BYTES) return send(res, 413, { error: 'Request too large (2 MB max).' });
      try {
        body = JSON.parse(body);
      } catch {
        return send(res, 400, { error: 'Body must be JSON.' });
      }
    }
    if (!body || typeof body !== 'object') return send(res, 400, { error: 'Body must be JSON.' });
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;
  const expected = process.env.APP_PASSCODE;
  if (!apiKey) return send(res, 500, { error: 'Server is missing DEEPSEEK_API_KEY. Set it in Vercel env vars and redeploy.' });
  if (!expected) return send(res, 500, { error: 'Server is missing APP_PASSCODE. Set it in Vercel env vars and redeploy.' });

  if (!passcodeOk(body.passcode, expected)) return send(res, 401, { error: 'Wrong passcode.' });
  if (dailyBudgetSpent()) return send(res, 429, { error: 'Daily limit reached. Try again tomorrow, or raise DAILY_LIMIT.' });

  const image = typeof body.image === 'string' ? body.image : '';
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const context = typeof body.context === 'string' ? body.context.trim().slice(0, MAX_CONTEXT_CHARS) : '';
  if (!image && !text) return send(res, 400, { error: 'Add a screenshot or paste the conversation.' });
  if (image.length > MAX_IMAGE_CHARS) return send(res, 413, { error: 'Image too large (1 MB max after resize).' });
  let cleanImage = '';
  if (image) {
    const n = normalizeImage(image);
    if (n.error) return send(res, 400, { error: n.error });
    cleanImage = n.url;
  }
  if (text.length > MAX_TEXT_CHARS) return send(res, 413, { error: 'Pasted text too long.' });

  const tone = Object.hasOwn(TONES, body.tone) ? body.tone : 'mix';
  const avoid = Array.isArray(body.avoid)
    ? body.avoid.filter((a) => typeof a === 'string').slice(0, 9).map((a) => a.slice(0, 200))
    : [];

  try {
    const result = await generate({
      apiKey,
      model: process.env.DEEPSEEK_MODEL || 'deepseek-flash',
      image: cleanImage || undefined,
      text,
      context,
      tone,
      avoid,
    });
    // format:"texts" adds a flat list of reply strings, handy for an iOS Shortcut menu.
    if (body.format === 'texts') return send(res, 200, { ...result, texts: result.replies.map((r) => r.text) });
    return send(res, 200, result);
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message });
    return send(res, 500, { error: 'Unexpected server error.' });
  }
}
