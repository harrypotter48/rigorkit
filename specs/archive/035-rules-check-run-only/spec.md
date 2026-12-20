# Spec 035 — rules-check ignores run-only DevBooster configs
> Status: approved · Tier: story · DoD: normal · Owner repo: rigorkit · Affected repos: rigorkit
> Origin: none — defect found closing 033/034: a `.devbooster/config.yaml` with only `run:` makes `devbooster check` fail, so `rules-check` prints an engine error each turn.
## Context and goal
`.devbooster/config.yaml` now also declares `run` tasks. `rules-check` treats any tracked config as a rules file and calls the engine, which rejects a config without `rules:`. Goal: a project whose tracked configs declare only `run` is reported as having no mechanical rules, the same notice used when no config exists.
## Users / actors
Agents and owners running `rules-check` (stop hook, verify).
## User stories
- H1: As owner I want projects that adopt `devbooster run` without rules to stay free of rule-engine errors.
## Acceptance
`rules-check` on a run-only project prints `rules-check: project has no mechanical rules` (exit 2, never as "no findings") and does not call the engine; every other project behaves as before.
## Invariants
- INV-1: `rules-check` writes nothing in the project (024 INV-1) and an unrunnable check is never "no findings" (024 INV-3).
- INV-2: Configs without `run:` keep counting as rules files, even without `rules:` (existing behavior).
## Functional requirements (EARS)
### rules-check (H1)
- RF-1: WHEN every tracked `.devbooster/config.yaml` declares a top-level `run:` and none declares a top-level `rules:`, THE SYSTEM SHALL stop with `project has no mechanical rules` without calling the engine.
- RF-2: WHEN at least one tracked config declares `rules:` or declares neither `run:` nor `rules:`, THE SYSTEM SHALL run the engine as before.
## Non-functional requirements
Content ratchet at 0% growth; no change to `install.sh` or `bin/rigorkit`.
## Test scenarios
### RF-1
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | tracked config has only `run:` | rules-check | exit 2, notice "no mechanical rules", engine not called |
| RF-1.E1 | edge | run-only config with `# rules:` comment and indented `rules:` | rules-check | still no mechanical rules |
| RF-1.F1 | failure | run-only config, engine missing | rules-check | same notice, not "engine not available" |
| RF-1.S1 | security | run-only config in a subfolder | rules-check from there | project-wide answer, nothing written |
### RF-2
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-2.H1 | happy | config has `run:` and `rules:` | rules-check | engine called |
| RF-2.E1 | edge | config has only `schema: 1` | rules-check | engine called |
| RF-2.F1 | failure | root run-only, subfolder config with `rules:` | rules-check | engine called |
| RF-2.S1 | security | `rules:` only inside a quoted value | rules-check | not counted as rules |
## Out of scope
DevBooster accepting a config without `rules:` (other repo, in parallel).
## Completion criteria
- Scenarios green; 024 tests unchanged and green; ratchet passes.
## Questions and answers
1. Fix in rigorkit now, DevBooster in parallel? → yes, slice 035 first (owner).
2. Notice wording? → reuse the existing `project has no mechanical rules`.
## Open questions
None.
