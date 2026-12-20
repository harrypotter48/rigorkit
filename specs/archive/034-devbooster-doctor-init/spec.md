# Spec 034 — DevBooster discovery, doctor guidance and init proposal
> Status: approved · Tier: story · DoD: normal · Owner repo: rigorkit · Affected repos: rigorkit
> Origin: none — follow-up of 033: harness gaps found when asking whether an installed version works end to end.
## Context and goal
033 made `devbooster run` the path for mechanical tasks, but (1) the hook finds DevBooster only through PATH, unlike other helpers that try `~/.dev-productivity-suite/bin/devbooster` first; (2) a project without `.devbooster/config.yaml` silently keeps the old guidance; (3) nothing tells the owner that the harness hooks are missing. Goal: the hook finds the managed DevBooster, `doctor` reports what is missing with the exact command, and `core-init` proposes the run tasks. `--with-devbooster` stays install-only (owner decision A).
## Users / actors
Owner; agents; `rigorkit doctor`; `core-init`.
## User stories
- H1: As owner I want the hook to find the DevBooster Rigorkit installed so redirects work without PATH setup.
- H2: As owner I want `doctor` to tell me which project lacks run tasks or harness hooks, with the command to fix it.
- H3: As owner I want `core-init` to propose the run tasks of a project from what it already declares.
## Acceptance
Hook redirects with the managed DevBooster outside PATH; `doctor` prints one warning per gap per project, changes nothing and keeps its exit status; `core-init` shows an exact `.devbooster/config.yaml` diff and writes only after approval.
## Invariants
- INV-1: `doctor` never writes, and these warnings never make it exit 1.
- INV-2: The hook builds no command from its input; the DevBooster path is fixed (033 INV-4/INV-5 hold).
- INV-3: `--with-devbooster` does not install hooks or write project files.
- INV-4: `core-init` writes only approved files; it never guesses a command it cannot read from the project.
## Functional requirements (EARS)
### Hook (H1)
- RF-1: WHEN `~/.dev-productivity-suite/bin/devbooster` exists and supports `run`, THE SYSTEM SHALL use it for the redirect even if `devbooster` is not in PATH.
- RF-2: IF the managed path is absent, THEN THE SYSTEM SHALL fall back to `devbooster` in PATH, and to the old guidance if neither answers `supports run`.
### Doctor (H2)
- RF-3: WHEN a registered project exists and DevBooster supports `run` and `.devbooster/config.yaml` declares no `run` task, THE SYSTEM SHALL warn with the command to propose them (`core-init`, configuration-only).
- RF-4: WHEN the project declares run tasks and its Claude Code or Codex settings hold no rigorkit `harness-hook` entry, THE SYSTEM SHALL warn with `rigorkit install --harness --agent <agent> --project <path>`.
- RF-5: WHILE DevBooster is absent or lacks `run`, THE SYSTEM SHALL print neither warning.
### Init (H3)
- RF-6: WHEN DevBooster supports `run`, THE SYSTEM SHALL have `core-init` propose `.devbooster/config.yaml` tasks (test, build, lint, typecheck) taken from the project's own declared scripts, as an exact diff awaiting approval.
- RF-7: IF a task has no declared command in the project, THEN THE SYSTEM SHALL omit it and report the gap.
## Non-functional requirements
Content ratchet 0% growth; `help/doctor.txt` and man page stay in step (`tools/generate-man.mjs`); changes to `bin/rigorkit`/`install.sh` need `--dry-run` in both scopes (not expected here).
## Test scenarios
### RF-1/RF-2
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | managed devbooster only, not in PATH | raw `npm test` | redirects to `devbooster run test` |
| RF-1.E1 | edge | both exist | raw test | managed one is the one asked |
| RF-2.F1 | failure | neither answers | raw test | old guidance |
| RF-2.S1 | security | PATH has a fake `devbooster` and managed is valid | raw test | managed wins, fake never run |
### RF-3..RF-5
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-3.H1 | happy | supported, no config | `doctor` | one warning with the core-init command, exit unchanged |
| RF-4.H1 | happy | tasks declared, no hook entry | `doctor` | warning with `install --harness` command |
| RF-4.E1 | edge | hook entry present | `doctor` | no warning |
| RF-5.F1 | failure | no devbooster | `doctor` | no warnings, exit unchanged |
| RF-3.S1 | security | project path with quotes/spaces | `doctor` | path shell-quoted, nothing written |
### RF-6/RF-7
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-6.H1 | happy | scripts test/build declared | core-init skill | proposes exact diff, waits approval |
| RF-7.H1 | happy | no lint script | core-init skill | lint omitted, gap reported |
## Out of scope
DevBooster itself; Cursor/OpenCode hooks; making `--with-devbooster` install the harness; game lane approval text.
## Completion criteria
- All scenarios green; ratchet and rules-check pass; doctor manual demo on a temp project.
## Questions and answers
1. Should `--with-devbooster` install the harness? → no, doctor only reminds (owner, option A).
4. Harness detection scope? → Claude Code and Codex only, each in its own project file; checked only when its folder exists in the project (owner).
5. Content ratchet? → offset by trimming core text, no growth (owner).
6. Version? → patch 0.12.1 (owner).
## Open questions
None.
