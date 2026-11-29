import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execSync } from 'node:child_process';

test('no API key material in tracked files, and client code never references the key', () => {
  const files = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean);
  const keyLike = /sk-[A-Za-z0-9]{16,}/;
  for (const f of files) {
    if (f.endsWith('.png')) continue;
    assert.ok(!keyLike.test(fs.readFileSync(f, 'utf8')), `key-like string in ${f}`);
  }
  const html = fs.readFileSync('index.html', 'utf8');
  assert.ok(!/DEEPSEEK|deepseek\.com/i.test(html), 'index.html must not reference DeepSeek or the key');
});
