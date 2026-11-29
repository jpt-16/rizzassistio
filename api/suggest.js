import crypto from 'node:crypto';
import { SYSTEM_PROMPT, buildUserText, TONES } from '../prompt.js';

const API_URL = 'https://api.deepseek.com/chat/completions';
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB request cap
const MAX_IMAGE_CHARS = 1_400_000; // ~1 MB of JPEG once base64-encoded
const MAX_TEXT_CHARS = 8000;
const MAX_CONTEXT_CHARS = 500;
const MAX_TOKENS = 400;
const ATTEMPT_TIMEOUT_MS = 15000;

// Best-effort per-IP limiter. State lives in one serverless instance's memory,
// so it is a speed bump, not a guarantee. Fine for a single-user app.
const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const hits = new Map();

export function _resetRateLimit() {
  hits.clear();
}

function rateLimited(ip, now = Date.now()) {
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < RATE_WINDOW_MS)) hits.delete(k);
  }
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
  if (!Array.isArray(replies) || replies.length !== 3) return null;
  const out = [];
  for (const r of replies) {
    if (!r || typeof r.text !== 'string' || !r.text.trim()) return null;
    out.push({ label: typeof r.label === 'string' && r.label.trim() ? r.label.trim() : 'Option', text: r.text.trim() });
  }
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
    const hasImage = Array.isArray(userContent) && userContent.some((p) => p.type === 'image_url');
    if (hasImage && (res.status === 400 || res.status === 415 || res.status === 422) && IMAGE_REJECT_RE.test(detail)) {
      throw new HttpError(422, 'The model does not accept images. Paste the conversation text instead.');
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

function send(res, status, body) {
  res.status(status).json(body);
}

export default async function handler(req, res) {
  res.setHeader?.('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    return send(res, 405, { error: 'Use POST.' });
  }

  const declared = Number(req.headers?.['content-length'] || 0);
  if (declared > MAX_BODY_BYTES) return send(res, 413, { error: 'Request too large (2 MB max).' });

  if (rateLimited(clientIp(req))) return send(res, 429, { error: 'Too many requests. Try again later.' });

  let body = req.body;
  if (typeof body === 'string') {
    if (body.length > MAX_BODY_BYTES) return send(res, 413, { error: 'Request too large (2 MB max).' });
    try {
      body = JSON.parse(body);
    } catch {
      return send(res, 400, { error: 'Body must be JSON.' });
    }
  }
  if (!body || typeof body !== 'object') return send(res, 400, { error: 'Body must be JSON.' });

  const apiKey = process.env.DEEPSEEK_API_KEY;
  const expected = process.env.APP_PASSCODE;
  if (!apiKey) return send(res, 500, { error: 'Server is missing DEEPSEEK_API_KEY. Set it in Vercel env vars and redeploy.' });
  if (!expected) return send(res, 500, { error: 'Server is missing APP_PASSCODE. Set it in Vercel env vars and redeploy.' });

  if (!passcodeOk(body.passcode, expected)) return send(res, 401, { error: 'Wrong passcode.' });

  const image = typeof body.image === 'string' ? body.image : '';
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const context = typeof body.context === 'string' ? body.context.trim().slice(0, MAX_CONTEXT_CHARS) : '';
  if (!image && !text) return send(res, 400, { error: 'Add a screenshot or paste the conversation.' });
  if (image && !/^data:image\/(jpeg|png|webp);base64,/.test(image)) return send(res, 400, { error: 'Image must be a base64 data URL (jpeg, png or webp).' });
  if (image.length > MAX_IMAGE_CHARS) return send(res, 413, { error: 'Image too large (1 MB max after resize).' });
  if (text.length > MAX_TEXT_CHARS) return send(res, 413, { error: 'Pasted text too long.' });

  const tone = Object.hasOwn(TONES, body.tone) ? body.tone : 'mix';
  const avoid = Array.isArray(body.avoid)
    ? body.avoid.filter((a) => typeof a === 'string').slice(0, 9).map((a) => a.slice(0, 200))
    : [];

  try {
    const result = await generate({
      apiKey,
      model: process.env.DEEPSEEK_MODEL || 'deepseek-flash',
      image: image || undefined,
      text,
      context,
      tone,
      avoid,
    });
    return send(res, 200, result);
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message });
    return send(res, 500, { error: 'Unexpected server error.' });
  }
}
