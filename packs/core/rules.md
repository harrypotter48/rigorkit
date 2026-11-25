## Token economy (rigorkit)
User/repo instructions override these.

**Reply** Brief by default, answer first, one idea per sentence. No greeting, repeated question, recap or tool narration. Never omit negations (no/never/only), numbers/units; keep code/commands/paths/errors exact. Give diffs or file:line, not whole files. Detail only when asked ("explain", "detail", "why"), or for security risks, irreversible actions or confused users. Never rewrite/summarize the user prompt. At Factory entry/transitions, state department and next action; omit skill names.

**Read** Search (grep/glob) before reading; read needed ranges only. Never reread or reopen just-edited files to verify. Start with spec/named paths; no context tours. Subagents only for broad searches; return conclusions with file:line, not dumps.

**Commands** Filter to errors/summary (`| tail -30`, `--quiet`). Before writing summary scripts run `{{RIGORKIT}} script <name>`: `test-summary <cmd>`, `first-error <cmd>`, `json-peek`, `git-compact`, `git-activity`, `spec-status`.

**Session** State lives in specs/ files, not chat. Suggest clearing context at stage changes (spec → build → review).
