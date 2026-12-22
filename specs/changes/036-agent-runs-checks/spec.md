# Spec 036 — The agent runs the checks when the hard harness is installed
> Status: approved · Tier: story · DoD: normal · Owner repo: rigorkit · Affected repos: rigorkit
> Origin: HU-34 — owner request (2026-12-22): the agent must run lint, build, test and typecheck itself through DevBooster, and ask the owner to run them only when the hard harness is not installed.

## Context and goal
033 made `devbooster run <task>` the way to run these tasks, but running them is not stated as mandatory, `AGENTS.md:17` still asks separate authorization for build, lint and typecheck, and `sdd-builder` still asks for an explicit request.

## Users / actors
Owner; agents; projects using rigorkit.

## User stories
- H1: As the owner I want the agent to run the checks itself so that I do not have to.

## Acceptance
In a project with the harness, the agent runs the four tasks without asking. Without it, the agent gives the owner the exact commands.

## Invariants
- INV-1: Missing evidence is pending, never green.
- INV-2: Install, migrations, seeds, deploy, browser, Docker and e2e still need an explicit request.
- INV-3: Stricter project or user gates win.

## Functional requirements (EARS)
### Running checks (H1)
- RF-1: WHILE the hard harness is installed for the current tool and the task is declared, WHEN a change needs test, build, lint or typecheck, THE SYSTEM SHALL run `devbooster run <task>` itself, without asking.
- RF-2: IF the hard harness is not installed, THEN THE SYSTEM SHALL not run them, SHALL give the owner the `devbooster run <task>` commands and the harness install command, and SHALL report them pending.
- RF-3: IF the harness is installed but DevBooster is absent or the task undeclared, THEN THE SYSTEM SHALL say so, report pending and run no raw command.
- RF-4: THE SYSTEM SHALL state the same rule in every skill, agent and project document that gates these commands, the website section included.
- RF-5: THE SYSTEM SHALL carry the rule in `packs/core/rules.md`.
- RF-6: THE SYSTEM SHALL count only the Claude Code and Codex hooks as a hard harness; Cursor and OpenCode follow RF-2.

## Non-functional requirements
Tool-neutral text. `rules.md` at most 300 tokens. Content growth needs an owner-approved baseline.

## Test scenarios
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | harness, declared lint | change ready | agent runs it |
| RF-1.F1 | failure | command exits non-zero | agent reports | failing, not green |
| RF-2.H1 | happy | no harness | change ready | commands given, pending |
| RF-2.E1 | edge | harness for another tool only | change ready | same as no harness |
| RF-3.E1 | edge | task undeclared | change ready | pending, no raw command |
| RF-3.S1 | security | task name not in config | change ready | nothing executed |
| RF-4.H1 | happy | packs and AGENTS.md | content check | no contradicting gate text |
| RF-2.F1 | failure | no harness, red tests written | agent reaches test(red) | waits for the owner's result, no commit |
| RF-5.H1 | happy | global rules installed | work outside SDD | same rule, at most 300 tokens |
| RF-6.E1 | edge | OpenCode deny rules only | change ready | commands given, pending |

## Out of scope
DevBooster changes; new harness support for Cursor or OpenCode.

## Completion criteria
- Scenarios covered; content check and `rules-check` pass.
- Demo in one project with the harness and one without.

## Questions and answers
1. Who runs the checks? → the agent, mandatory, with the hard harness; the owner without it (owner, 2026-12-22).
2. Tests without harness? → the owner runs them too, unit and integration included, red and green (owner).
3. Cursor and OpenCode? → they count as no harness (owner).
4. Global rule? → yes, in `packs/core/rules.md` (owner).
5. Website check and build? → same rule as the rest (owner).

## Open questions
None.
