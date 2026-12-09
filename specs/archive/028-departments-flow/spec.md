# Spec 028 — Departments are the flow, the lane fills them
> Status: approved · Tier: story · DoD: normal · Owner repo: rigorkit · Affected repos: rigorkit
> Origin: HU-22 — rigorkit calls itself a factory, but the agent follows the SDD stage list and labels work by spec ID. The five departments must always be known and named; what each one does depends on the lane being run.

## Context and goal
The factory spec already defines five departments (Understand, Design, Build, Verify, Learn) and a lane that adapts them to a work type. In use, the only instruction the agent always sees is one line of the global rules that says updates name "the department" without listing them. The agent then follows the SDD stage table, whose columns carry stage numbers and skill names, and it labels work with the spec or change ID. Several skills and agents declare "caller" or a generic department, so nothing tells a reader which department a station belongs to. The goal is that the departments become the visible, fixed flow, the lane becomes the table that says what each department does, and a spec ID is only a reference.

## Users / actors
- The owner who reads the agent's updates and approves gates.
- The agent that coordinates work, and the skills and agents it calls.
- A future lane author who adds a lane without touching the departments.

## User stories
- H1: As an owner I want every update to open with the department and what it will do, and close with its result and the next department or approval, so I always know where the work is.
- H2: As an owner I want a spec ID or stage number to appear only as a reference, never as the name of the work.
- H3: As an agent I want one table per lane that maps each department to its stations, so I know what comes first and what comes after without inferring it.
- H4: As an owner resuming work I want to be told the department the work is in, then the stage inside it.
- H5: As a maintainer I want a check that fails when a skill or agent does not declare its department.

## Acceptance
The global rules name the five departments and require the `Department · action` and `result → next` format with IDs only as references; the SDD README shows a Department column in its stage table and a table of the software lane (department → stations); every SDD skill and agent states its department or states that it takes the caller's; `sdd-resume` reports the department first; the repository's own rules and the project template say the same; and a test fails if any declaration is missing.

## Invariants
- INV-1: The five departments and their names are fixed; a lane or a project configuration never removes or renames one, it only decides what each one does.
- INV-2: Stage numbers, skill names and the SDD method are unchanged; only their presentation and the declarations change.
- INV-3: Nothing here grants authority: gates, approvals, frozen tests and the owner's acceptance stay as they are.
- INV-4: Packs, skills and agents keep their names; no content grows beyond what the new rule and tables need.

## Functional requirements (EARS)
### Departments in every update (H1, H2)
- RF-1: THE SYSTEM SHALL state in the global rules the five department names, require each user-facing update to open with the department and its actions and to close with its result and the next department or approval, and forbid using a spec ID, change ID, stage number or skill name as the label of the work (an ID may appear as a reference).
### The lane maps departments to stations (H3)
- RF-2: THE SYSTEM SHALL show in the SDD pack README a Department column on every stage, and a table of the software lane that lists, for each department, the stations that run in it and states that the lane defines what each department does.
### Every member declares its department (H5)
- RF-3: THE SYSTEM SHALL have every SDD skill and agent declare one of the five departments, or declare that it takes the department of its caller or of the current work; WHEN a declaration is missing or names another department, THE SYSTEM SHALL fail the toolkit tests.
### Resume reports the department (H4)
- RF-4: WHEN `sdd-resume` reports the state of a change, THE SYSTEM SHALL name the department first and the stage inside it, and SHALL use the lane table to say the next department or approval.
### Same rule in repository and project (H1, H2)
- RF-5: THE SYSTEM SHALL carry the RF-1 rule, in the same wording, in this repository's own rules and in the instruction template that `sdd-init` installs in projects, and SHALL record the amendment in the factory-lanes capability at archive.

## Non-functional requirements
- The added global-rules text is one compact paragraph; the content measurement shows no pack above its baseline.

## Test scenarios
### RF-1
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | the core rules | read | they list Understand, Design, Build, Verify, Learn and the open/close format |
| RF-1.E1 | edge | the rules | read | they say an ID may appear only as a reference |
| RF-1.F1 | failure | the rules | search for the old line that names "the department" without listing them | not found |
| RF-1.S | n/a — documentation, no input crosses a boundary | | | |
### RF-2
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-2.H1 | happy | the SDD README | read the stage table | every stage row has a Department |
| RF-2.E1 | edge | the SDD README | read | a table lists each of the five departments with its stations, and the test-preparation station is in Build |
| RF-2.F1 | failure | the README | search for a stage with no department | none |
| RF-2.S | n/a — documentation | | | |
### RF-3
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-3.H1 | happy | every SDD skill and agent | the check runs | each declares a department or "caller" |
| RF-3.E1 | edge | `sdd-explain`, `sdd-resume`, `sdd-explorer`, `sdd-reviewer` | the check runs | each says it takes the department of its caller or of the current work |
| RF-3.F1 | failure | a skill whose department line is removed | the check runs | the test fails naming it |
| RF-3.S | n/a — documentation | | | |
### RF-4
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-4.H1 | happy | the resume skill | read | it requires the department first, then the stage |
| RF-4.E1 | edge | work in the middle of Design | read | it says the next is Build or an approval from the lane table |
| RF-4.F1 | failure | no change ID | read | it still lists changes and asks, as before |
| RF-4.S | n/a — documentation | | | |
### RF-5
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-5.H1 | happy | the repository rules and the sdd-init template | read | both carry the RF-1 rule |
| RF-5.E1 | edge | the rule in the three places | compare | the same wording |
| RF-5.F1 | failure | the template | read | no project-specific names added |
| RF-5.S | n/a — documentation | | | |

## Out of scope
- A new lane, a lane engine or executable workflows.
- Renaming packs, skills, agents or stage numbers.
- Changing the project configuration schema.
- Migrating projects that already installed the old template (they update with `rigorkit update`).
- Changing the roadmap order or the SDD gates.

## Completion criteria
- All scenarios tested/green; checker none missing.
- The standard checks pass: full suite, content measurement, install dry runs in both scopes, man page check.
- Manual read of the three texts by the owner at acceptance.

## Questions and answers
1. What is the flow? → The five departments, always known and named; the lane decides what each does (owner, 2026-12-08).
2. What labels the work? → The department; the spec ID is a reference only (owner, 2026-12-08).
3. Who sets the order? → A table per lane that maps departments to stations, not the SDD stage list alone (owner, 2026-12-08).
4. Does it start from a new change? → Yes, a new change, run autonomously to completion with scoped tests and SDD commits, no push or merge (owner, 2026-12-08).
5. How does the agent resume? → By department first, then the stage (owner, 2026-12-08, "resume por departamento").
6. Assumed by the agent under "sigue autónomo", to be confirmed at acceptance: test preparation stays in Build as the repository already states; explain, resume, explorer and reviewer take the caller's department; the check is a toolkit test, not a new CLI command; no new lane is added.

## Open questions
- None.

## Delivery evidence
- Base `62d2aa0` (docs of this change); test(red) `e47cd7d` (15 tests: 10 red, 5 regression guards). Implementation `0ec948e` and budget fit `8e34b77`.
- Full suite `node --test tools/test/*.test.mjs`: 957 tests, 953 pass, 0 fail, 2 skipped, 2 todo. `check-branch-trace --base 62d2aa0`: PASS. `check-scenarios --strict`: 20 scenarios. Content measurement: sdd 14520 ≤ 14521, rules.md 273 tokens (rendered fits 300). `generate-man --check`: PASS.
- Budget fit trimmed existing wording: core rules (dropped "first use too", shortened Read/Session clauses), template (`Learn=archive.`, `Verify=review/acceptance`, "Report gaps", "recheck edits/resume"), the four agents ("existing authority" → "authority"), resume ("announce moves"). The template keeps the open/close format (`Department · actions` / `result → next`).
- Not run: `check-frozen-tests` (the constitution declares no `Test paths`, a pre-existing gap); independent `sdd-reviewer` review; the real-install dry run beyond `install.sh --dry-run --global`. Pending, not green. Capability `factory-lanes` amendment (RF-5) and archive are left for the owner's acceptance.
