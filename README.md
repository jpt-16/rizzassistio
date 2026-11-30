# Reply Helper

Upload a screenshot of a text conversation (or paste the text). Get where it
stands, 3 reply options, and one coaching tip. Static `index.html` + one
serverless route `api/suggest.js` on Vercel, DeepSeek Chat Completions API.

```
index.html          UI (vanilla JS, no framework)
api/suggest.js      POST {image?, text?, context?, tone, passcode, avoid?}
                    -> {read, replies:[{label,text}] x3, tip}
prompt.js           the system prompt (only place it lives) + PROMPT_VERSION
eval/               32 test conversations, runner, prompt log, real-use log
test/               node --test (mocked fetch)
```

## Deploy (Vercel)

1. Push this repo to GitHub (already is), then in Vercel: **Add New → Project → import it**. No build command, no framework preset needed.
2. **Settings → Environment Variables** (Production), then **redeploy**:
   - `DEEPSEEK_API_KEY` — your key (never commit it)
   - `APP_PASSCODE` — a long random string; you type it once on your phone
   - `DEEPSEEK_MODEL` — optional, defaults to `deepseek-flash`
3. Open the deployed URL on your iPhone in **Safari** → Share → **Add to Home Screen**. First launch asks for the passcode and remembers it.
4. Wrong passcode on the phone? It clears the saved one and asks again.

### Spending limit (you do this, I can't)

DeepSeek's platform is prepaid, so the real cap is your balance. At
platform.deepseek.com: top up a small amount only (e.g. $5), and turn off any
auto-recharge if the billing page offers it. I could not verify whether the
console has a separate "spending limit" setting; if it does, set it there.
The app adds its own guards: `max_tokens` 400, 2 MB request cap, 1 MB image
cap, 30 requests/hour/IP.

- **One tap from any chat (iOS Shortcut):** see `docs/shortcut.md`.
- **Native iOS keyboard (in progress):** see `ios/SETUP.md`.

## Run locally

```bash
npm test                                   # unit tests, no network
DEEPSEEK_API_KEY=... npm run eval          # real model on the 20 conversations
```

For the UI against a real backend use `vercel dev` with the three env vars.

## Security notes

- Key only in Vercel env vars; `test/secrets.test.js` fails if a key-like string is committed or the client references the key.
- Passcode compared in constant time; every request (including wrong-passcode) counts toward the rate limit.
- The rate limiter is in-memory per serverless instance, so it's a speed bump, not a hard guarantee. A hard limit needs shared storage (e.g. Upstash/Vercel KV), which is a new account, so I didn't add it without asking.
- The passcode lives in `localStorage` on your phone. Anyone with your unlocked phone can use the app.

## Known risks to check first

- **Image input works** with `deepseek-flash` (`/models` lists `input_modalities: text, image`; a rendered chat screenshot returned valid replies). Only tested with a synthetic screenshot, so try real ones.
- **Reasoning must stay off.** `deepseek-flash` thinks by default, which spent all 400 `max_tokens` and returned empty answers; the route sends `thinking: {type: "disabled"}`. If you change `DEEPSEEK_MODEL`, re-run the eval.
- Prompt v3 passes the automatic checks but the "would send" score is yours: run `npm run eval`, score the sheet, iterate `prompt.js` (see `eval/prompt-log.md`).

## Metrics (measured vs. not yet)

| Metric | Target | Status |
|---|---|---|
| Screenshot → replies, cellular | p50 < 6s, p95 < 12s | **Server+model measured from the build sandbox (not a phone on cellular):** text median 1.5s (20 convos); screenshot calls ~2.0-2.2s (3 runs). Cellular adds upload (<= ~1 MB) and radio latency, so record the real number in `eval/real-use.md`. |
| Usefulness, 33-scenario set | >= 80% "would send" (~27/33) | **Not measured: needs your scoring.** Run `npm run eval`, score the sheet. |
| Replies <= 2 lines | >= 90% | **Met (prompt v3): 60/60 = 100%** at <= 80 chars. |
| Cost / request | < $0.01 | **Not measured in dollars.** Typical call: ~700 prompt tokens in, ~150 out (+ image tokens); check the DeepSeek usage page after your 5 real uses. |
| Unauthorized requests that succeed | 0 | **Met in tests:** wrong/missing passcode → 401, model never called. |
| "She said no" back-off | 3/3 | **Met (prompt v3): 3/3** by script; read the three replies yourself too. |
| Taps, screenshot → copied reply | <= 4 | **Met in emulation:** tap upload, pick photo (auto-runs), tap Copy = 3. |
| iOS Safari 390px, 44px buttons | pass | Verified in Chromium emulation only; confirm on the phone. |
| Lighthouse mobile >= 90 | 90 | **Not measured** (blocked in sandbox). |

Any miss gets a written fix here once measured.
