# Prompt version log

Target: >= 80% of conversations (was 16/20 on the first 20; now 32 scenarios, so ~26/32) scored "would send" (4+), >= 90% replies <= 2 lines,
3/3 "she said no" cases recommend backing off.

| Version | Date | Change | Replies <=2 lines | Said-no back-off | Would send (of 20) |
|---|---|---|---|---|---|
| v1 | 2026-11-29 | Initial prompt (also exposed bug: thinking on by default ate max_tokens; fixed by `thinking: disabled` in the API call, 12/20 errors -> 0) | 45/60 = 75% (fail) | 2/3 by script (the miss was a checker false negative; reply content did back off) | not scored |
| v2 | 2026-11-29 | Hard 65-char limit in prompt, "count before answering"; if she says stop, tip says one brief ack or no reply | 60/60 = 100% | 3/3 | not scored |
| v3 | 2026-11-29 | No "me too/same/I did that too" or invented facts about him | 60/60 = 100% | 3/3 | not scored (user scores) |
| v4 | 2026-11-29 | Teen voice for replies; flirty + confident options required when she's engaged; "not just small talk" | 60/60 = 100% | 3/3 | not scored |
| v5 | 2026-11-29 | The assistant itself (read/tip) speaks like an older-brother/best-friend coach to a teen guy, not an AI; no digs at her | 57/57 | 3/3 after fixing a brittle checker regex | not scored |
| v6 | 2026-11-29 | Situation playbooks (flirting -> make her smile/blush via specific compliments and teasing; barely knows her -> stand-out opener; she's mad -> own it, no flirting; sad -> warm first). Eval set 20 -> 32 scenarios. Server keeps first 3 valid replies if model returns 4 | 96/96 = 100% | 3/3 | not scored (user scores) |
| v7 | 2026-11-29 | "Stumped" mode: answer her latest message only, lines easy to tweak; bolder flirty option; plans stay public. Added scenario 33 (from user's reference video: DM heating up, she's in her room) | 99/99 | 3/3 | not scored |
| v8 | 2026-11-29 | v7 still produced "come be bored with me" / "what're you up to in there?" on #33; banned come-over/room phrasing explicitly | 99/99 (3 runs) | 3/3 | not scored (user scores) |
| v9 | 2026-11-30 | v8 run 2 still said "chillin in my room too, but yours sounds more fun"; banned the words room/home in replies; eval now auto-flags private-meetup wording | 99/99 | 3/3, private-place hits 0 | not scored (user scores) |

To log a new version: edit `prompt.js`, bump `PROMPT_VERSION`, run `npm run eval`,
score the sheet in `eval/results/`, add a row here.

Known limitation (v3): when she asks "you?" the reply must say *something* about him,
so the model can still invent a small detail (e.g. "mine was chill"). Decide whether you
want bracket placeholders like `[what you did]` instead; they are honest but not sendable as-is.
