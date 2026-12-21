# Plan 033 — DevBooster run harness
Spec: spec.md (approved). Decisions all owner-approved; none new.
## Design
- B1 hook: in `packs/core/scripts/harness-hook`, map each refused tool to a task (test; build; lint; typecheck: tsc→typecheck, eslint→lint). Redirect to `devbooster run <task>` only if `<cwd>/.devbooster/config.yaml` declares `run.<task>` and `devbooster supports run` succeeds (fixed argv, never built from input); else old REFUSALS text (RF-1, RF-2, INV-5).
- B2 config: `.devbooster/config.yaml` with `schema: 1` and `run.test` (RF-3).
- B3 gates text: remove owner waits for test(red)/test(amend)/plan/tasks in sdd-tests, sdd-implement, sdd-plan, sdd-tasks, sdd-verify (evidence from `devbooster run`), sdd-init templates, `factory-checks.mjs` messages, AGENTS.md, lane.yaml, READMEs (RF-4..RF-8). Keep hash/integrity checks, spec gate, INV-1 list.
- B4 close: VERSION minor bump, CHANGELOG, content ratchet (no growth), rules.md ≤300 tokens.
## Risks
Existing tests that assert the old approval text (check-frozen-tests, 011, 025) change with B3.
