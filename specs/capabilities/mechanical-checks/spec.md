# Capability — Mechanical checks for reviewers

> Status: current · Owner repo: rigorkit · DoD: normal

## Context and goal
What a rule cannot see is for the reviewers; what a rule can see is checked by the project's rule engine. rigorkit supplies the bridge: one `rigorkit script` that runs the project's mechanical check and formats it for agents, run by the callers of the reviewers.

## Users / actors
- The owner of a project that keeps mechanical rules in `.devbooster/`.
- `sdd-implement` and `sdd-verify`, which run the script before the independent reviewers.
- `architecture-reviewer` and `frontend-reviewer` (readonly, no commands).

## Current contracts
- RF-1: `sdd-implement` and `sdd-verify` run `rigorkit script rules-check [--base <base>]` before the reviewers (base in review mode, none in audit) and pass its output, or its notice when it ends with exit 2, which never blocks. (024)
- RF-2: `rules-check` resolves the rules file from the work tree root, finds the engine like `code-context` and `git-compact` (handshake `supports check`), runs `check --format json` and prints one line per finding (`severity rule file:line message`, `introduced` or `pre-existing` when known), a `Summary:` line and an `Exit: N` line. (024)
- RF-3: Exit 0 no blocker, 1 a blocker, 2 could not run, with one `rules-check:` line (no engine, no rules, not a Git repository, an engine error cut to its first non-empty line, invalid output or a finding missing `rule`, `severity`, `file`, `line` or `message`). Control characters are escaped; nothing is written in the project and nothing names the engine. (024)
- RF-4: The reviewers list the output as given; an introduced blocker (in review mode, one with no pre-existing flag) is a high finding; warnings, information and pre-existing findings are only listed; in audit all findings are pre-existing and shown as a debt table by rule, severity, count and worst folders (zero when none). (024)
- RF-5: Without output, with a notice or with exit 2, a reviewer repeats the reason in one line, reviews only its semantic scope and marks the verdict incomplete, never clean; an `Exit: 1` with no listed blocker is never clean. (024)
- RF-6: The reviewers no longer check dependency direction, UI network calls, naming, suffixes, folder shapes, exports or route file structure; they keep business logic in the wrong layer (architecture) and single-use components beside their parent, code shared by two or more components, and logic in routes beyond what a rule detects (frontend). (024)
- RF-7: `architecture-boundaries` and `frontend-structure` keep design guidance only (layers, ports and adapters, order of a new operation, where code belongs) and state that conventions are the project's rules in `.devbooster/`. (024)
- RF-8: the frozen-test, branch-trace and scenario checks are asked to DevBooster with `rigorkit script verify <tests|trace|scenarios>`, CI included; rigorkit publishes no copy. Without a DevBooster that has the check, the script says it could not check and how to fix it, and that never counts as passed. This is an owner-approved exception to the soft dependencies of the constitution. (015)

## Scenario coverage
`tools/test/024-rules-check.test.mjs`: 64 tests for RF-1 to RF-7 (behavior tests of the script with a fake engine on temporary Git repositories, static tests of the reviewer, caller, skill and README text, and the content ratchet). The reviewers' behavior is covered only as text: no test runs a model.

## Out of scope
- The hook and permission harness for Claude Code, Codex and OpenCode (HU-19, HU-20).
- Creating a project's rules, and DevBooster itself.
- A second mechanical tool behind the script.
- A cap or a per-rule summary in audit mode, and a length limit on the error line (deferred).

## Verification references
- `specs/archive/015-comprobadores-en-devbooster/` (rigorkit's share; the full agreement lives in DevBooster), tests `tools/test/015-*.test.mjs`.
- `specs/archive/024-reviewers-devbooster/` (spec with AMEND-024-A and AMEND-024-B, plan, tasks, freeze.md, closure.md).
