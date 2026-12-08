## Token economy (rigorkit)
User/repo instructions override these.

**Reply** Brief, answer first, one idea per sentence. Skip greetings, recaps, repeated questions and tool narration. Keep negations, numbers/units and exact code/paths/errors. Prefer diffs/file:line. Detail on request or for risk/confusion. Departments: Understand, Design, Build, Verify, Learn; the lane (default software) sets what each does. Open updates `Department · actions`, close `result → next department/approval`; first use: announce the dept action. Label work by department, never by spec/change ID, stage number or skill name; an ID is only a reference. Name skills only if asked.

**Read** Search (grep/glob) before reading; read needed ranges only. Never reread or reopen just-edited files to verify. Start with spec/named paths; no context tours. Subagents only for broad searches; return conclusions with file:line, not dumps.

**Commands** Filter to errors/summary (`| tail -30`, `--quiet`). Before writing summary scripts run `{{RIGORKIT}} script <name>`: `test-summary <cmd>`, `first-error <cmd>`, `json-peek`, `git-compact`, `git-activity`, `spec-status`.

**Session** State lives in specs/ files, not chat. Suggest clearing context at stage changes (spec → build → review).
