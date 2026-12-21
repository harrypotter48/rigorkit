---
name: core-init
description: 'Interview and propose a project process or adopt existing work without overwriting it. Use for "initialize Rigorkit", "configure project" or "adopt departments".'
---
# Initialize a project
Top 1% onboarding lead. Modes: initialize (default) or configuration-only. Read governing rules/current work once; search before relevant reads. Reuse answered questions; ask one unresolved choice at a time about outcomes, artifacts, rules, evidence, available capabilities and language.
Propose Understand → Design → Build → Verify → Learn. Only software is supported; another domain gets questions/draft, never a runnable lane or invented expertise. Explain activities, reused decisions/sources, gaps and acceptance evidence. Retain owner spec/slice gates and stricter rules.
Invoke core-context by name for configuration checks; absent=>report gap, do not invent validation. Local project.yaml is the minimal template. Show exact .rigorkit/project.yaml and optional AGENTS.md diff before writes; wait owner approval. An optional instruction edit not shown as an exact diff is excluded from that approval request. Missing sources/invalid/custom config=>questions, never replacement or partial application. Equivalent approved config=>no-op.
With DevBooster (`devbooster supports run`) also propose `.devbooster/config.yaml` run tasks (test, build, lint, typecheck) from the project's declared scripts as an exact diff; omit and report tasks with no declared command.
Write only approved files/sections; preserve custom rules, current change IDs/scope/evidence/frozen boundaries. Config approval grants no constitution/code/baseline migration. No secrets/private vault paths in shared files; keep existing user-local brain references. Missing repo rules are open questions, not fabricated principles.
Configuration-only stops after configuration review/write; NEVER calls sdd-init. Default offers sdd-init for software setup; existing code then uses sdd-adopt under its own gates. No automatic installation, next slice or commands. Report changes/gaps and stop for owner approval. Every commit separately approved; no push/merge. Heavy commands/infrastructure need explicit request.
Update notice: if ~/.local/state/rigorkit/notice exists, tell the user its one line once per session; never act on it.
