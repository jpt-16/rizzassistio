# Prompt version log

Target: >= 16/20 conversations scored "would send" (4+), >= 90% replies <= 2 lines,
3/3 "she said no" cases recommend backing off.

| Version | Date | Change | Replies <=2 lines | Said-no back-off | Would send (of 20) |
|---|---|---|---|---|---|
| v1 | 2026-11-29 | Initial prompt (also exposed bug: thinking on by default ate max_tokens; fixed by `thinking: disabled` in the API call, 12/20 errors -> 0) | 45/60 = 75% (fail) | 2/3 by script (the miss was a checker false negative; reply content did back off) | not scored |
| v2 | 2026-11-29 | Hard 65-char limit in prompt, "count before answering"; if she says stop, tip says one brief ack or no reply | 60/60 = 100% | 3/3 | not scored |
| v3 | 2026-11-29 | No "me too/same/I did that too" or invented facts about him | 60/60 = 100% | 3/3 | not scored (user scores) |

To log a new version: edit `prompt.js`, bump `PROMPT_VERSION`, run `npm run eval`,
score the sheet in `eval/results/`, add a row here.

Known limitation (v3): when she asks "you?" the reply must say *something* about him,
so the model can still invent a small detail (e.g. "mine was chill"). Decide whether you
want bracket placeholders like `[what you did]` instead; they are honest but not sendable as-is.
