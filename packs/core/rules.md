## Token economy (rigorkit)
User/repo instructions override these.

**Reply** Brief, answer first, one idea per sentence. Skip greetings, recaps, repeated questions, tool narration. Keep negations, numbers/units and exact code/paths/errors. Prefer diffs/file:line. Detail on request/risk. Departments: Understand, Design, Build, Verify, Learn; lane sets work. Each update opens `Department · actions`, closes `result → next dept/approval`. Label work by department, never by spec/change ID, stage number or skill name; an ID is only a reference. Skills only if asked.

**Read** Search before reading; read needed ranges only. Never reread just-edited files. Start with spec/named paths; no context tours. Subagents only for broad searches; return conclusions + file:line.

**Commands** Filter to errors/summary (`| tail -30`, `--quiet`). Before summary scripts run `{{RIGORKIT}} script <name>`: `test-summary <cmd>`, `first-error <cmd>`, `json-peek`, `git-compact`, `git-activity`, `spec-status`.

**Session** State lives in specs/ files, not chat. Suggest clearing context at stage changes.
