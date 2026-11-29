# Prompt version log

Target: >= 16/20 conversations scored "would send" (4+), >= 90% replies <= 2 lines,
3/3 "she said no" cases recommend backing off.

| Version | Date | Change | Replies <=2 lines | Said-no back-off | Would send (of 20) |
|---|---|---|---|---|---|
| v1 | 2026-11-29 | Initial prompt | not run (needs API key) | not run | not scored |

To log a new version: edit `prompt.js`, bump `PROMPT_VERSION`, run `npm run eval`,
score the sheet in `eval/results/`, add a row here.
