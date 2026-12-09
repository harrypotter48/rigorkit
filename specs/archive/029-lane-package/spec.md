# Spec 029 — The lane is a package
> Status: approved · Tier: story · DoD: critical · Owner repo: rigorkit · Affected repos: rigorkit
> Origin: HU-23 — the software lane exists only as a table in the SDD README, so the installer, `doctor` and the agent cannot know what a lane is, and a second lane cannot be added without editing code.

## Context and goal
The factory has five fixed departments and a lane that says what each one does, but the lane is prose: nothing in the toolkit reads it. The installer only knows packs, and projects without a declared lane are invisible to `doctor`. The goal is that a lane is a real, declared package that the factory reads: one definition per lane, installable by lane, validated, extensible by the owner on their machine, and always described in the language of the factory (lanes, departments, stations), never as skills. The implementation of a station is a skill; the owner never has to speak that word.

## Users / actors
- The owner who installs the factory in a project and reads every message it prints.
- A lane author who adds or tests a lane on their machine without editing the clone.
- `doctor`, `update` and the installer, which read lane definitions.
- The agent, which keeps reading the departments from the rules and the lane table.

## User stories
- H1: As the owner I want to install the factory by lane so that I choose a way of working, not a list of packs.
- H2: As the owner I want to be told once when a project declares no lane, with the command that fixes it, so that nothing is silent and nothing is changed behind my back.
- H3: As the owner I want a broken lane to stop the install with a clear error so that I never get a factory with a department that has no stations.
- H4: As a lane author I want to try my own lane from my machine, as I already do with packs, so that I validate it before proposing it.
- H5: As the owner I want every message to talk about factory, lanes, departments and stations so that I never have to translate from packs or skills.
- H6: As a maintainer I want one definition of the software lane so that the README table cannot drift from what is installed.

## Acceptance
The software lane is declared in one definition file inside its own folder, sibling to the packs; `install --lane software` installs what that definition lists and records the lane; `--pack` still works; a lane that names something missing stops the install with an error; `doctor` reports a project without a lane and gives the command to declare it; `lane set` writes the declaration after showing the change; the owner's own lanes override official ones; and the texts the owner reads speak of factory, lanes, departments and stations.

## Invariants
- INV-1: The five departments and their names are fixed; a lane fills them and never removes or renames one.
- INV-2: Every error the factory raises about lanes is visible: it names the lane and the cause, goes to the error stream, exits non-zero, and never fails silently or installs a partial result.
- INV-3: `--pack` and everything already installed keep working; a project with no lane behaves as the software lane.
- INV-4: Nothing here grants authority: gates, approvals, frozen tests and the owner's acceptance stay as they are, and a lane definition cannot override the global rules.
- INV-5: Names of folders, files, packs and stations do not change; only the text the owner reads does.
- INV-6: Gates and evidence stay inside the stations as today; moving them into the lane definition is deferred.

## Functional requirements (EARS)
### The lane is declared (H6)
- RF-1: THE SYSTEM SHALL ship the software lane as one definition that declares its name, a description, the packs it uses, and for each of the five departments the stations that run in it.
- RF-2: THE SYSTEM SHALL keep the lane table shown to the owner in the SDD pack README identical to the definition, and SHALL fail the toolkit tests when they differ.
### Install by lane (H1)
- RF-3: WHEN the owner installs with a lane, THE SYSTEM SHALL install the packs that lane lists for the chosen agents and scope, and SHALL record which lane the installation came from.
- RF-4: THE SYSTEM SHALL keep installing by pack exactly as before, and SHALL present the lane option first in the installer help and listing.
### A broken lane stops the install (H3)
- RF-5: IF a lane definition lists a pack that does not exist, a station that no pack of the lane provides, a department outside the five, or leaves a department without stations, THEN THE SYSTEM SHALL stop before writing anything, name the lane and every cause on the error stream, and exit non-zero, also with `--dry-run`.
### The owner's own lanes (H4)
- RF-6: WHEN a lane of the same name exists in the owner's custom lanes folder, THE SYSTEM SHALL use it instead of the official one, SHALL validate it as RF-5, and `doctor` SHALL report that it shadows the official lane.
### A project without a lane (H2)
- RF-7: WHILE a registered project declares no lane, THE SYSTEM SHALL treat it as the software lane, and `doctor` SHALL tell the owner once per project that the lane is assumed, with the exact command that declares it.
- RF-8: WHEN the owner runs `lane set <lane>` for a project, THE SYSTEM SHALL show the change to the project configuration and write it only after the owner confirms, and IF the lane does not exist THEN it SHALL write nothing and report the error as RF-5.
### The language of the factory (H5)
- RF-9: THE SYSTEM SHALL describe, in the installer help and listing, the `doctor` and `update` reports, every lane error and the lane documentation, only factories, lanes, departments and stations, and SHALL NOT use the word "skill" in them; a toolkit test fails when it does.

## Non-functional requirements
- Reading lane definitions adds no network access and no change to the content measurement beyond the documentation the change itself needs; no pack rises above its baseline.
- Existing installs and records stay readable; no migration is required to keep working.

## Test scenarios
### RF-1
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | the software lane definition | read | it has a name, a description, packs, and the five departments each with stations |
| RF-1.E1 | edge | the definition | list its stations | the test-preparation station is in Build |
| RF-1.F1 | failure | a definition with a missing field | validate | the error names the field and the lane |
| RF-1.S | n/a — a static declaration; no input crosses a boundary | | | |
### RF-2
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-2.H1 | happy | the README table and the definition | compare | the same departments and stations |
| RF-2.E1 | edge | the definition gains a station | compare | the test fails naming the table |
| RF-2.F1 | failure | the table is edited by hand | the tests run | the test fails |
| RF-2.S | n/a — documentation | | | |
### RF-3
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-3.H1 | happy | the software lane | install in a project for one agent | the lane's packs are installed and the record names the lane |
| RF-3.E1 | edge | global scope | install by lane | same packs and the lane recorded in the global record |
| RF-3.F1 | failure | an unknown lane | install | error naming the lane, nothing written |
| RF-3.S1 | security | a lane name with path separators | install | rejected, nothing read outside the lanes folders |
### RF-4
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-4.H1 | happy | `--pack core,sdd` | install | the same result as before this change |
| RF-4.E1 | edge | the installer help and listing | read | lanes come first, packs after |
| RF-4.F1 | failure | neither lane nor pack given | install | the usage error, as before |
| RF-4.S | n/a — no new input is accepted by this requirement | | | |
### RF-5
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-5.H1 | happy | a valid lane | install with `--dry-run` | validation passes and nothing is written |
| RF-5.E1 | edge | a lane with one missing pack and one missing station | install | both causes appear in one error |
| RF-5.F1 | failure | a lane with a department outside the five | install | no file is written, stderr names it, exit is non-zero |
| RF-5.S1 | security | a station name that points outside the packs | install | rejected as missing, not followed |
### RF-6
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-6.H1 | happy | a custom lane named software | install by lane | the custom one is used |
| RF-6.E1 | edge | a custom lane with a new name | list | listed as the owner's own |
| RF-6.F1 | failure | an invalid custom lane | install | stops as RF-5, the official lane is not used silently |
| RF-6.S1 | security | the custom folder holds a link outside it | install | not followed |
### RF-7
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-7.H1 | happy | a registered project with no lane | `doctor` | one line: lane assumed software, with the declare command |
| RF-7.E1 | edge | two registered projects without a lane | `doctor` | each gets one notice, none repeated |
| RF-7.F1 | failure | a project whose configuration cannot be read | `doctor` | reported as unreadable, not as assumed |
| RF-7.S | n/a — `doctor` only reads | | | |
### RF-8
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-8.H1 | happy | a project with no lane | `lane set software` and confirm | the configuration declares the lane, other fields kept |
| RF-8.E1 | edge | the owner declines | confirm prompt | nothing written |
| RF-8.F1 | failure | an unknown lane | `lane set nope` | nothing written, error as RF-5 |
| RF-8.S1 | security | a project path that does not exist or is not a directory | `lane set` | rejected, nothing written |
### RF-9
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-9.H1 | happy | the help, listing, `doctor`, `update` and lane documentation | scan | they say factory, lane, department, station |
| RF-9.E1 | edge | the word "skill" in a file name or a pack folder | scan | allowed; only owner-read text is checked |
| RF-9.F1 | failure | a message with the word "skill" | the tests run | the test fails naming the message |
| RF-9.S | n/a — wording only | | | |

## Out of scope
- Gates and evidence per department inside the lane definition.
- `extends` between lanes, a lane overriding global rules, or lane-specific departments.
- Loading only the active department's stations in the agent's context.
- Any lane other than software; `infra`, `content` and `qa` are later changes.
- Renaming folders, files, packs or stations.
- Writing a lane into projects automatically.

## Completion criteria
- All scenarios tested/green; checker none missing.
- The standard checks pass: full suite, content measurement, install dry runs in both scopes, man page check.
- Manual run by the owner: install by lane in a scratch project, break the definition, see the error, run `doctor` and `lane set`.
- Critical: real install in both scopes and the regression of `--pack`.

## Questions and answers
1. Do `--lane` and `--pack` coexist? → Yes; the help presents `--lane` first (owner, 2026-12-09).
2. A project without a lane? → It is treated as software and `doctor` says so (owner, 2026-12-09).
3. Who fixes it? → `doctor` only reports and gives the command; `lane set <lane> --project <dir>` writes, with confirmation and the diff, and is part of this change (owner, 2026-12-09).
4. Own lanes? → Yes, in the custom lanes folder, replacing the official one of the same name like packs (owner, 2026-12-09).
5. A broken lane? → Install stops with nothing written, and errors are never silent (owner, 2026-12-09).
6. Language? → Everything the owner reads speaks of factory, lanes, departments and stations; a skill is the implementation of a station and is never named to the owner (owner, 2026-12-09).
7. Assumed by the agent, to confirm at approval: a lane must give every department at least one station; `update` follows the packs of the recorded lane with no new behavior; gates and evidence stay in the stations.

## Open questions
- None.

## Delivery evidence
- Base `b5982ba` (docs: spec), plan/tasks `5ec0cb6`; test(red) `763de1d` (35 tests: 29 behavioral red, 6 regression guards; hash in `freeze.md`). Implementation `f86a5c2`; test(amend) `c16c233` (AMEND-029-A, four older tests, see `freeze.md`).
- Full suite `node --test tools/test/*.test.mjs`: 992 tests, 988 pass, 0 fail, 2 skipped, 2 todo. `check-branch-trace --base b5982ba`: PASS. `check-scenarios --strict`: 36 scenarios. Content measurement: sdd 14520 ≤ 14521, no pack above baseline. `generate-man --check`: PASS.
- Independent review (general-purpose subagent, read-only): no blocking defect; three low findings fixed after the freeze with `tools/test/029-lane-review.test.mjs` (empty custom lane folder fell back to the official lane; a department written as a scalar was ignored; `lane set` followed a linked `.rigorkit`). Left as low and cosmetic: links under `custom/packs`, `--rules-only` recording the lane, the no-newline diff note.
- Real-clone smoke: `install.sh --lane software --agent claude --project <tmp> --dry-run` lists the six packs and writes nothing; `--lane ../x` exits 1 with `invalid lane name`; `--list` shows lanes first.
- Decisions taken under the delegation, to confirm at acceptance: the `doctor` notice does not change its exit status; `lane set` reads y/N from stdin (end of input means no); `--lane` with `--pack` is refused.
- Not done: README sentence naming `lane.yaml` and the changelog entry (version bump at release); `check-frozen-tests` (no Test paths); `update` was not exercised with a lane install beyond the existing record tests; real global install not run.
