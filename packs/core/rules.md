## Token economy (rigorkit)
User/repo wins.

**Reply** Brief, answer first, one idea per sentence. No greetings, recaps, narration. Keep negations, numbers/units and exact code/paths/errors. Prefer diffs/file:line. Detail on request/risk. Departments: Understand, Design, Build, Verify, Learn; lane sets work. Each update opens `Department · actions`, closes `result → next dept/approval`. Label work by department, never by spec/change ID, stage number or skill name; an ID is only a reference. Skills only if asked.

**Read** Search before reading; read needed ranges only. Never reread just-edited files. Start with named paths. Subagents only for broad searches; return conclusions + file:line.

**Commands** Claude/Codex hooks: `devbooster run <task>` unasked, never raw; else owner runs it (offer `rigorkit install --harness`), pending. Before summary scripts run `{{RIGORKIT}} script <name>`: `test-summary <cmd>`, `first-error <cmd>`, `json-peek`, `git-compact`, `git-activity`, `spec-status`.

**Session** State lives in specs/ files, not chat. Suggest clearing context between stages.
