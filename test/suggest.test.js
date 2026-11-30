import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import handler, { _resetRateLimit } from '../api/suggest.js';

const GOOD = {
  read: 'She is warm and engaged.',
  replies: [
    { label: 'Playful', text: 'a' },
    { label: 'Warm', text: 'b' },
    { label: 'Direct', text: 'c' },
  ],
  tip: 'Keep it light.',
};
const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const PNG = 'data:image/jpeg;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABh6FO1AAAAABJRU5ErkJggg==';
const realFetch = globalThis.fetch;
let calls;

function modelResponse(content, status = 200) {
  return new Response(
    status === 200 ? JSON.stringify({ choices: [{ message: { content } }] }) : content,
    { status, headers: { 'content-type': 'application/json' } }
  );
}
function mockFetch(...responses) {
  calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push({ url, body: JSON.parse(opts.body), headers: opts.headers });
    const r = responses.shift();
    if (!r) throw new Error('unexpected extra fetch');
    return typeof r === 'function' ? r() : r;
  };
}
function call(body, { headers = {}, method = 'POST', ip = '1.1.1.1' } = {}) {
  const res = {
    code: 0,
    json(b) { this.body = b; return this; },
    status(c) { this.code = c; return this; },
    setHeader() {},
  };
  return handler({ method, body, headers: { 'x-forwarded-for': ip, ...headers } }, res).then(() => res);
}

beforeEach(() => {
  _resetRateLimit();
  process.env.DEEPSEEK_API_KEY = 'test-key';
  process.env.APP_PASSCODE = 'sesame';
  delete process.env.DEEPSEEK_MODEL;
  delete process.env.DAILY_LIMIT;
  delete process.env.RATE_LIMIT_PER_HOUR;
  mockFetch();
});
afterEach(() => { globalThis.fetch = realFetch; });

test('wrong passcode -> 401, model never called', async () => {
  const r = await call({ text: 'hi', passcode: 'nope' });
  assert.equal(r.code, 401);
  assert.equal(calls.length, 0);
});

test('missing passcode -> 401', async () => {
  assert.equal((await call({ text: 'hi' })).code, 401);
});

test('empty input -> 400', async () => {
  assert.equal((await call({ passcode: 'sesame' })).code, 400);
  assert.equal((await call({ passcode: 'sesame', text: '   ' })).code, 400);
});

test('no API key configured -> 500 with clear message', async () => {
  delete process.env.DEEPSEEK_API_KEY;
  const r = await call({ text: 'hi', passcode: 'sesame' });
  assert.equal(r.code, 500);
  assert.match(r.body.error, /DEEPSEEK_API_KEY/);
});

test('non-POST -> 405', async () => {
  assert.equal((await call({}, { method: 'GET' })).code, 405);
});

test('happy path: text, returns exactly 3 replies', async () => {
  mockFetch(modelResponse(JSON.stringify(GOOD)));
  const r = await call({ text: 'Her: hey!', tone: 'playful', passcode: 'sesame' });
  assert.equal(r.code, 200);
  assert.equal(r.body.replies.length, 3);
  assert.deepEqual(Object.keys(r.body).sort(), ['read', 'replies', 'tip']);
  assert.equal(calls[0].body.model, 'deepseek-flash');
  assert.equal(calls[0].body.max_tokens, 400);
  assert.deepEqual(calls[0].body.thinking, { type: 'disabled' });
  assert.equal(calls[0].headers.Authorization, 'Bearer test-key');
});

test('DEEPSEEK_MODEL env overrides the default model', async () => {
  process.env.DEEPSEEK_MODEL = 'other-model';
  mockFetch(modelResponse(JSON.stringify(GOOD)));
  await call({ text: 'hi', passcode: 'sesame' });
  assert.equal(calls[0].body.model, 'other-model');
});

test('image is sent as base64 data URL image_url part', async () => {
  mockFetch(modelResponse(JSON.stringify(GOOD)));
  const r = await call({ image: IMG, passcode: 'sesame' });
  assert.equal(r.code, 200);
  const parts = calls[0].body.messages[1].content;
  assert.equal(parts.find((p) => p.type === 'image_url').image_url.url, IMG);
});

test('base64 with line breaks is cleaned before sending', async () => {
  mockFetch(modelResponse(JSON.stringify(GOOD)));
  const r = await call({ image: 'data:image/jpeg;base64,/9j/4AAQ\nSkZJRg==\n', passcode: 'sesame' });
  assert.equal(r.code, 200);
  assert.equal(calls[0].body.messages[1].content[1].image_url.url, 'data:image/jpeg;base64,/9j/4AAQSkZJRg==');
});

test('wrong mime label is corrected from the real bytes (png labelled jpeg)', async () => {
  mockFetch(modelResponse(JSON.stringify(GOOD)));
  await call({ image: PNG, passcode: 'sesame' });
  assert.match(calls[0].body.messages[1].content[1].image_url.url, /^data:image\/png;base64,/);
});

test('HEIC screenshot -> 400 telling user to convert to JPEG', async () => {
  const heic = 'data:image/jpeg;base64,' + Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 0, 0, 0, 0]).toString('base64');
  const r = await call({ image: heic, passcode: 'sesame' });
  assert.equal(r.code, 400);
  assert.match(r.body.error, /JPEG/);
});

test('model fails to decode the image -> clear 422, not "does not accept images"', async () => {
  mockFetch(modelResponse('{"error":{"message":"Failed to decode image: invalid base64"}}', 400));
  const r = await call({ image: IMG, passcode: 'sesame' });
  assert.equal(r.code, 422);
  assert.match(r.body.error, /could not read/i);
});

test('rejects non data-URL image and oversized image', async () => {
  assert.equal((await call({ image: 'http://x/y.jpg', passcode: 'sesame' })).code, 400);
  const big = 'data:image/jpeg;base64,' + 'A'.repeat(1_500_000);
  assert.equal((await call({ image: big, passcode: 'sesame' })).code, 413);
});

test('bad JSON once -> retries and succeeds', async () => {
  mockFetch(modelResponse('not json at all'), modelResponse(JSON.stringify(GOOD)));
  const r = await call({ text: 'hi', passcode: 'sesame' });
  assert.equal(r.code, 200);
  assert.equal(calls.length, 2);
});

test('wrong reply count counts as bad output and is retried', async () => {
  const two = { ...GOOD, replies: GOOD.replies.slice(0, 2) };
  mockFetch(modelResponse(JSON.stringify(two)), modelResponse(JSON.stringify(GOOD)));
  const r = await call({ text: 'hi', passcode: 'sesame' });
  assert.equal(r.code, 200);
  assert.equal(r.body.replies.length, 3);
});

test('JSON wrapped in code fences is accepted', async () => {
  mockFetch(modelResponse('```json\n' + JSON.stringify(GOOD) + '\n```'));
  assert.equal((await call({ text: 'hi', passcode: 'sesame' })).code, 200);
  assert.equal(calls.length, 1);
});

test('bad JSON twice -> 502, only 2 attempts', async () => {
  mockFetch(modelResponse('nope'), modelResponse('still nope'));
  const r = await call({ text: 'hi', passcode: 'sesame' });
  assert.equal(r.code, 502);
  assert.equal(calls.length, 2);
});

test('model rejects images -> 422 telling user to paste text', async () => {
  mockFetch(modelResponse('{"error":{"message":"Unsupported content type: image_url"}}', 400));
  const r = await call({ image: IMG, passcode: 'sesame' });
  assert.equal(r.code, 422);
  assert.match(r.body.error, /paste/i);
});

test('other upstream errors -> 502 with message', async () => {
  mockFetch(modelResponse('boom', 500));
  const r = await call({ text: 'hi', passcode: 'sesame' });
  assert.equal(r.code, 502);
});

test('upstream 402 gives a clear balance message', async () => {
  mockFetch(modelResponse('Insufficient Balance', 402));
  const r = await call({ text: 'hi', passcode: 'sesame' });
  assert.match(r.body.error, /balance|limit/i);
});

test('network failure -> 504', async () => {
  mockFetch(() => { throw new Error('ECONNRESET'); });
  assert.equal((await call({ text: 'hi', passcode: 'sesame' })).code, 504);
});

test('"avoid" list is passed to the model', async () => {
  mockFetch(modelResponse(JSON.stringify(GOOD)));
  await call({ text: 'hi', avoid: ['old reply one'], passcode: 'sesame' });
  assert.match(calls[0].body.messages[1].content, /old reply one/);
});

test('10 wrong-passcode requests all fail; 31st request from same IP is rate limited', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await call({ text: 'hi', passcode: 'x' })).code, 401);
  for (let i = 0; i < 20; i++) await call({ text: 'hi', passcode: 'x' });
  assert.equal((await call({ text: 'hi', passcode: 'sesame' })).code, 429);
  assert.equal(calls.length, 0);
});

test('rate limit is per IP', async () => {
  for (let i = 0; i < 31; i++) await call({ text: 'hi', passcode: 'x' }, { ip: '9.9.9.9' });
  assert.equal((await call({ text: 'hi', passcode: 'x' }, { ip: '8.8.8.8' })).code, 401);
});

test('oversized request (content-length > 2 MB) -> 413', async () => {
  const r = await call({ text: 'hi', passcode: 'sesame' }, { headers: { 'content-length': String(3 * 1024 * 1024) } });
  assert.equal(r.code, 413);
});

test('API key is never echoed in responses', async () => {
  mockFetch(modelResponse('boom', 500));
  const r = await call({ text: 'hi', passcode: 'sesame' });
  assert.ok(!JSON.stringify(r.body).includes('test-key'));
});

test('daily budget: authenticated requests beyond DAILY_LIMIT -> 429, model not called', async () => {
  process.env.DAILY_LIMIT = '3';
  mockFetch(...[1, 2, 3].map(() => modelResponse(JSON.stringify(GOOD))));
  for (let i = 0; i < 3; i++) assert.equal((await call({ text: 'hi', passcode: 'sesame' })).code, 200);
  const r = await call({ text: 'hi', passcode: 'sesame' });
  assert.equal(r.code, 429);
  assert.match(r.body.error, /daily/i);
  assert.equal(calls.length, 3);
});

test('wrong-passcode traffic does not use up the daily budget', async () => {
  process.env.DAILY_LIMIT = '2';
  for (let i = 0; i < 10; i++) await call({ text: 'hi', passcode: 'bad' }, { ip: `5.5.5.${i}` });
  mockFetch(modelResponse(JSON.stringify(GOOD)));
  assert.equal((await call({ text: 'hi', passcode: 'sesame' })).code, 200);
});

test('RATE_LIMIT_PER_HOUR env is honoured', async () => {
  process.env.RATE_LIMIT_PER_HOUR = '2';
  await call({ text: 'hi', passcode: 'x' });
  await call({ text: 'hi', passcode: 'x' });
  assert.equal((await call({ text: 'hi', passcode: 'x' })).code, 429);
});

test('4 replies -> first 3 kept, no retry', async () => {
  const four = { ...GOOD, replies: [...GOOD.replies, { label: 'Extra', text: 'd' }] };
  mockFetch(modelResponse(JSON.stringify(four)));
  const r = await call({ text: 'hi', passcode: 'sesame' });
  assert.equal(r.code, 200);
  assert.deepEqual(r.body.replies.map((x) => x.text), ['a', 'b', 'c']);
  assert.equal(calls.length, 1);
});

test('empty placeholder reply is skipped; 3 valid ones still returned', async () => {
  const withEmpty = { ...GOOD, replies: [GOOD.replies[0], { label: 'placeholder', text: '' }, GOOD.replies[1], GOOD.replies[2]] };
  mockFetch(modelResponse(JSON.stringify(withEmpty)));
  const r = await call({ text: 'hi', passcode: 'sesame' });
  assert.deepEqual(r.body.replies.map((x) => x.text), ['a', 'b', 'c']);
  assert.equal(calls.length, 1);
});

test('format:"texts" adds a flat texts array; default response has none', async () => {
  mockFetch(modelResponse(JSON.stringify(GOOD)), modelResponse(JSON.stringify(GOOD)));
  const a = await call({ text: 'hi', format: 'texts', passcode: 'sesame' });
  assert.deepEqual(a.body.texts, ['a', 'b', 'c']);
  const b = await call({ text: 'hi', passcode: 'sesame' });
  assert.equal(b.body.texts, undefined);
});

test('empty base64 (Shortcut chain produced nothing) -> 400 with a clear message, model not called', async () => {
  const r = await call({ image: 'data:image/jpeg;base64,', passcode: 'sesame' });
  assert.equal(r.code, 400);
  assert.match(r.body.error, /no screenshot data/i);
  assert.equal(calls.length, 0);
});

function callRaw(bytes, { headers = {}, url = '/api/suggest?tone=playful&format=texts', ip = '2.2.2.2' } = {}) {
  const res = {
    code: 0,
    json(b) { this.body = b; return this; },
    status(c) { this.code = c; return this; },
    setHeader() {},
  };
  const chunks = Buffer.isBuffer(bytes) ? [bytes] : bytes;
  const req = {
    method: 'POST',
    url,
    headers: { 'x-forwarded-for': ip, 'content-type': 'image/jpeg', ...headers },
    async *[Symbol.asyncIterator]() { for (const c of chunks) yield c; },
  };
  return handler(req, res).then(() => res);
}
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1]);

test('raw image upload: bytes become a data URL, tone/format come from the query', async () => {
  mockFetch(modelResponse(JSON.stringify(GOOD)));
  const r = await callRaw(JPG, { headers: { 'x-passcode': 'sesame' } });
  assert.equal(r.code, 200);
  assert.deepEqual(r.body.texts, ['a', 'b', 'c']);
  const url = calls[0].body.messages[1].content[1].image_url.url;
  assert.ok(url.startsWith('data:image/jpeg;base64,/9j/'));
  assert.match(calls[0].body.messages[1].content[0].text, /Playful|teas/i);
});

test('raw upload: wrong or missing passcode -> 401, model not called', async () => {
  assert.equal((await callRaw(JPG, { headers: { 'x-passcode': 'nope' } })).code, 401);
  assert.equal((await callRaw(JPG)).code, 401);
  assert.equal(calls.length, 0);
});

test('raw upload: empty body -> 400 no screenshot data', async () => {
  const r = await callRaw(Buffer.alloc(0), { headers: { 'x-passcode': 'sesame' } });
  assert.equal(r.code, 400);
  assert.match(r.body.error, /no screenshot data/i);
});

test('raw upload: over 2 MB -> 413', async () => {
  const big = [Buffer.alloc(1_500_000, 1), Buffer.alloc(1_000_000, 1)];
  const r = await callRaw(big, { headers: { 'x-passcode': 'sesame' } });
  assert.equal(r.code, 413);
});

test('raw upload: image over the ~1 MB cap -> 413', async () => {
  const r = await callRaw(Buffer.concat([JPG, Buffer.alloc(1_200_000, 1)]), { headers: { 'x-passcode': 'sesame' } });
  assert.equal(r.code, 413);
});

test('raw upload works when served as application/octet-stream', async () => {
  mockFetch(modelResponse(JSON.stringify(GOOD)));
  const r = await callRaw(JPG, { headers: { 'x-passcode': 'sesame', 'content-type': 'application/octet-stream' } });
  assert.equal(r.code, 200);
});

test('raw upload: repeated ?avoid= params reach the model ("different ones")', async () => {
  mockFetch(modelResponse(JSON.stringify(GOOD)));
  const r = await callRaw(JPG, { headers: { 'x-passcode': 'sesame' }, url: '/api/suggest?tone=mix&avoid=first%20reply&avoid=second%20reply' });
  assert.equal(r.code, 200);
  const text = calls[0].body.messages[1].content[0].text;
  assert.match(text, /first reply/);
  assert.match(text, /second reply/);
});
