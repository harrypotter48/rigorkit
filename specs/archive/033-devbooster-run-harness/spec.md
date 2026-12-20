# Spec 033 — DevBooster run harness and autonomous red tests
> Status: approved · Tier: feature · DoD: normal · Owner repo: rigorkit · Affected repos: rigorkit (DevBooster ≥1.3.0 already deployed)
> Origin: none — owner request: mechanical commands run through DevBooster; agent sees only failures; drop test(red), plan and tasks approval waits.
## Context and goal
Agents spend tokens reading test/build output and waiting for approvals that add no information. DevBooster 1.3.0 `devbooster run <task>` prints one line on success and only the first diagnostics plus log path and exit code on failure. Goal: make it the only way agents run test, build, lint and typecheck, and remove the approval waits that its evidence makes redundant, without weakening integrity or quality gates.
## Users / actors
Owner; agents (builder, reviewers); harness hooks (Claude Code, Codex); projects using Rigorkit.
## User stories
- H1: As owner I want mechanical tasks run through DevBooster so agents spend fewer tokens with the same evidence.
- H2: As owner I want red tests committed and the flow to continue without my approval when they fail for the expected cause and hash/integrity checks hold.
- H3: As owner I want plan and tasks to continue without my approval, keeping only the spec interview as the design gate.
## Acceptance
Raw test/build/lint/typecheck commands are refused by the hook with a pointer to `devbooster run <task>`; skills, agents and rules no longer wait on owner approval for test(red), test(amend), plan or tasks; hash, integrity, reviewers and evidence checks still block.
## Invariants
- INV-1: Owner approval stays for the spec interview, new technical decisions, slice acceptance, close commit/push/merge, install/migrations/seeds/deploy/browser/Docker/e2e, and content growth.
- INV-2: `devbooster run` never reports ok when the command exit is non-zero; exit code is preserved.
- INV-3: Builder never edits frozen tests; changing them requires a cited test(amend) and passes the integrity check.
- INV-4: Missing or stale evidence is pending, never green.
- INV-5: Hook internal failures still end with exit 0 (025 INV-5).
## Functional requirements (EARS)
### Harness (H1)
- RF-1: WHEN a raw test, build, lint or typecheck command runs and the project declares that task in `.devbooster/config.yaml` and `devbooster supports run` succeeds, THE SYSTEM SHALL refuse it naming `devbooster run <task>`.
- RF-2: IF the task is undeclared or DevBooster is absent, THEN THE SYSTEM SHALL give the existing `test-summary`/`first-error` guidance.
- RF-3: THE SYSTEM SHALL ship `.devbooster/config.yaml` declaring the repo's test command.
- RF-4: WHILE verifying, THE SYSTEM SHALL take exit code and log path from `devbooster run` as evidence for test, build, lint and typecheck.
### Autonomous red tests (H2)
- RF-5: WHEN tests are written, THE SYSTEM SHALL run them with `devbooster run test` and, if they fail for the expected cause, commit test(red) with pinned hash/base/paths and continue without owner approval.
- RF-6: IF the tests pass or fail for another cause, THEN THE SYSTEM SHALL fix the tests and not advance.
- RF-7: WHEN the builder needs a frozen test changed, THE SYSTEM SHALL require a test(amend) commit citing the reason and passing the integrity check, without prior owner approval.
### Plan and tasks (H3)
- RF-8: WHEN plan and tasks are ready, THE SYSTEM SHALL continue to tests without an owner gate; the spec interview gate stays.
## Non-functional requirements
Content ratchet at 0% growth (text only removed or equal); `rules.md` ≤300 tokens; build/lint/typecheck tasks must not modify sources.
## Test scenarios
### RF-1
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | config declares test, DevBooster supports run | agent runs `npm test` | refused, message names `devbooster run test` |
| RF-1.E1 | edge | `devbooster run test` itself | hook sees it | allowed |
| RF-1.F1 | failure | hook input is malformed | hook runs | exit 0 |
| RF-1.S1 | security | command built with substitution/heredoc | hook parses | still detected, input never executed |
### RF-2
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-2.H1 | happy | task undeclared | raw test | old test-summary message |
| RF-2.E1 | edge | DevBooster missing | raw build | old first-error message |
| RF-2.F1 | failure | `supports run` errors | raw lint | old message, no crash |
| RF-2.S1 | security | config names another task | raw typecheck | not redirected |
### RF-5..RF-7
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-5.H1 | happy | red tests fail on spec scenarios | commit test(red) | allowed, hash pinned, no approval wait in skills |
| RF-6.F1 | failure | tests pass or fail on import/syntax | agent tries to advance | blocked, fix tests |
| RF-7.H1 | happy | builder needs a change | test(amend) cited | integrity check passes |
| RF-7.S1 | security | frozen test edited without test(amend) | integrity check | fails |
### RF-8
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-8.H1 | happy | plan and tasks written | skill ends | continues to tests, no approval text |
| RF-8.F1 | failure | spec not approved | plan requested | still blocked |
## Out of scope
DevBooster itself; Cursor/OpenCode hooks (rule text only); `lint --fix`; changing version policy of DevBooster install.
## Completion criteria
- All scenarios green via `devbooster run test`; checker none missing.
- Manual demo: raw `npm test` refused, `devbooster run test` allowed.
- Content ratchet and rules-check pass.
## Questions and answers
1. Where do task commands live? → `.devbooster/config.yaml` (owner).
2. Do hash/integrity checks stay? → yes (owner).
3. Do build/lint/typecheck need approval via DevBooster? → no (owner); other heavy commands still do.
4. What proves "fails for the expected cause"? → failure output names a test from the spec scenarios and is an assertion failure, not import/syntax/missing-runner (owner).
5. Version bump? → minor (owner).
6. Plan/tasks autonomy with a new technical decision? → no, INV-1 still stops for the decision (owner).
## Open questions
None.
