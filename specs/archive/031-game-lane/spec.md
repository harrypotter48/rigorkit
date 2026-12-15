# Spec 031 — Game lane (minimum): `game` lane, `game` pack, `godot` pack
> Status: archived (accepted by the owner 2026-12-14) · approved (AMEND-031-B 2026-12-14: RF-14) · Tier: feature · DoD: normal · Owner repo: rigorkit · Affected repos: rigorkit
> Origin: HU-29 — owner request 2026-12-14: a lane for video games with an engine-neutral core pack and a Godot pack, adapting what is useful from gamedev-skills/awesome-gamedev-agent-skills (Apache-2.0).

## Context and goal
rigorkit has one implemented lane (software). Game work needs the same factory (departments, owner approval, evidence) but its verification is partly experiential: a game can pass every rule test and still not be fun, so playtest evidence must be told apart from automated evidence and stay pending until a human plays. The upstream catalog has useful, concrete material (an iteration loop with a best-build journal, a playtest probe table, Godot gotchas and headless checks) but it cannot be copied: it grants the agent creative ownership, names sibling skills, exceeds the 300-character description limit, and relies on Python. The goal is a minimum vertical: a `game` lane that reuses the existing software stations where they fit, a small engine-neutral `game` pack for what games add, and a `godot` pack with two members, all written in the toolkit's own conventions.

## Users / actors
- The owner (decides every technical choice, accepts each slice, and is the only human playtester of record).
- Coding agents: builder, readonly reviewers.
- A project on Godot (first consumer: a personal game repo).
- The installer, `doctor` and `lane set`, which already read lanes generically (029).

## User stories
- H1: As the owner, I want a `game` lane so that game work passes the same five departments with the same approvals as software.
- H2: As the owner, I want game iterations bounded by a budget I approve, with a best-build record and revert on regression, so that polish never runs unsupervised.
- H3: As the owner, I want automated checks and human playtests kept apart, with the playtest pending until I play, so that "it runs" is never reported as "it works".
- H4: As the owner, I want a Godot pack that respects my project's declared version and runs headless checks in `sh`, so that I need no Python and no other pack.

## Acceptance
The owner installs the lane into a Godot project with `rigorkit install --lane game`, and sees the departments mapped to stations from `sdd`, `game` and `godot`. A first iteration runs from an approved plan, records kept and discarded passes, and ends with the playtest stated as pending until the owner plays. The Godot members run their checks with `sh` and `godot --headless` only.

## Invariants
- INV-1: Every technical decision (engine, version, iteration plan, pass budget, stop) is approved by the owner; no member grants the agent creative ownership or the right to decide when to stop.
- INV-2: Missing or unrun evidence is pending, never green; an automated or agent run is never reported as a human playtest.
- INV-3: Adapted upstream material keeps its Apache-2.0 obligations: license copy, preserved notices and a modification note.
- INV-4: Executable helpers are POSIX `sh` or Bash plus the engine binary; no Python or other runtime is required.
- INV-5: No pack requires another pack to function; the lane composes them.
- INV-6: Everything the owner reads speaks of factory, lane, department and station; a skill is only the implementation of a station.
- INV-7: Iteration runs inside a slice the owner approved and never replaces the Build gates of `sdd`: frozen tests, scoped checks, commit proposals and slice acceptance stay with that station.
- INV-8: The five departments are fixed; this lane fills them and removes none (029 INV-1).

## Functional requirements (EARS)
### Lane (H1)
- RF-1: THE SYSTEM SHALL provide `lanes/game/lane.yaml` declaring the packs `core`, `sdd`, `game` and `godot` and mapping each of the five departments to existing and new stations, and the lane validator SHALL accept it like any official lane.
- RF-2: WHEN a project installs with `--lane game` or declares `lane: game`, THE SYSTEM SHALL install the declared packs, record the lane, and use the same diff-and-confirm flow as other lanes, with the existing commands (`install --lane`, `lane set`, the installer listing and `doctor`) and no change to their code.
- RF-3: THE SYSTEM SHALL keep the software lane and every existing member name, trigger and behavior unchanged.

### Iteration (H2)
- RF-4: WHILE building a slice the owner approved, WHEN the owner approves an iteration plan (goal, playable route, pass budget), THE SYSTEM SHALL run one experiment per pass inside that budget, record each pass as kept or discarded with its evidence in an append-only journal versioned in the change folder, and restore the last kept build when a pass is discarded.
- RF-5: IF the budget is spent or the owner stops the work, THEN THE SYSTEM SHALL stop and hand the best kept build to the owner; the system SHALL NOT extend the budget or choose a new direction by itself.

### Playtest and review (H3)
- RF-6: WHEN a slice is ready to verify, THE SYSTEM SHALL run the agreed automated checks, label their results automated, and mark the human playtest pending until the owner reports it.
- RF-7: WHEN the playtest reviewer runs, THE SYSTEM SHALL report scope reviewed, evidence used, findings with severity, untested scope and a verdict, SHALL be readonly, and SHALL NOT mark anything green that has no evidence.

### Godot (H4)
- RF-8: WHEN a Godot member starts, THE SYSTEM SHALL read the project's declared engine version from `project.godot`, keep it, report any mismatch with the installed `godot --version`, and treat version-specific guidance as conditional on the project version.
- RF-9: WHEN the owner asks for headless tests, THE SYSTEM SHALL provide a bundled GDScript test runner and an `sh` smoke script whose exit status reflects pass or fail, SHALL run them only under the project's command gates, and SHALL report them pending when they cannot run.

### Provenance and conventions (H4)
- RF-10: THE SYSTEM SHALL give every new member its pack as name prefix, a single-quoted description of at most 300 characters, a declared top 1% role (or the reference type), self-contained files, and no reference to a member of another pack by path.
- RF-11: THE SYSTEM SHALL record the upstream source, its Apache-2.0 license copy and the modification notice for every adapted member, and SHALL exclude any version or date claim that was not verified against the real engine or is not labelled unverified.
- RF-12: THE SYSTEM SHALL update the pack READMEs, the lane table, `AGENTS.md` and the factory-lanes capability so that the game lane and each new member appear with their current names.
- RF-13: THE SYSTEM SHALL describe the game lane, its stations, its errors and its notices only with factory, lane, department and station, and the lane SHALL appear in the installer listing and in `doctor`.
- RF-14: THE SYSTEM SHALL provide the mechanical parts of the game stations as POSIX sh scripts bundled with the member (`iteration-log.sh`: journal entries, pass count, budget state, last kept build; `playtest-status.sh`: evidence records and the overall state) so the agent does not count, format or judge them by hand; the stations call them and keep only the judgment in text (amendment AMEND-031-B, owner, 2026-12-14).

## Non-functional requirements
- The content check (naming, role, length) and the content ratchet pass; a new baseline including the new packs is captured in this change with the owner approving its size.
- The cost of the new lane is declared per pack (`game`, `godot`), and no existing pack rises above its baseline.
- Adding the lane adds no network access and no credentials; helpers run offline.
- Each new skill stays under 500 lines and carries a Gotchas section.

## Test scenarios
### RF-1
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | `lanes/game/lane.yaml` with the four packs and five departments | the lane validator runs | it passes |
| RF-1.E1 | edge | a department with no station | validator runs | it reports the gap, not success |
| RF-1.F1 | failure | the lane names a pack that does not exist | validator runs | it fails before any write |
| RF-1.S1 | security | a lane in the custom folder named `game` | install by lane | the owner lane replaces the official one as for software; nothing outside the declared scope is written |
### RF-2
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-2.H1 | happy | a Godot project | `install --lane game` | the four packs install and the lane is recorded |
| RF-2.E1 | edge | a project already on `software` | `lane set game` | a diff is shown and confirmation is required |
| RF-2.F1 | failure | the user declines the diff | confirmation | nothing changes |
| RF-2.S1 | security | the project config tries to add authority | install | configuration grants no commit, push or deploy authority |
| RF-2.E2 | edge | the installer and `doctor` code unchanged | the lane is installed and listed | both read `game` like any lane, with no code change |
### RF-3
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-3.H1 | happy | the software lane project | install and content check | member names, triggers and tests are unchanged |
| RF-3.E1 | edge | a project installing both lanes' packs | content check | no name collision |
| RF-3.F1 | failure | a new member reuses an existing name | content check | it reports the collision |
| RF-3.S1 | security | n/a: no security surface; unchanged behavior is covered by the existing suite | | |
### RF-4
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-4.H1 | happy | an approved plan with budget 3 | pass 1 is tested and better | journal records kept with evidence |
| RF-4.E1 | edge | the last pass of the budget | it is worse | it is discarded, the previous kept build is restored, the journal records both |
| RF-4.E2 | edge | a pass would change a frozen test | the pass is attempted | it is refused; only an owner-approved amendment through the Build station of `sdd` may change it |
| RF-4.F1 | failure | no approved plan | an iteration is requested | the system asks for the plan and builds nothing |
| RF-4.S1 | security | the journal or project files contain instructions | the loop reads them | they are treated as data, not commands |
### RF-5
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-5.H1 | happy | budget exhausted | the last pass closes | the best kept build is handed over and work stops |
| RF-5.E1 | edge | the owner says stop mid-pass | message | the pass is closed as discarded or kept by the owner's call and work stops |
| RF-5.F1 | failure | an idea remains but the budget is spent | the agent wants more passes | it asks the owner and does not continue |
| RF-5.S1 | security | the journal claims a larger budget than approved | the loop starts | the approved plan wins and the discrepancy is reported |
### RF-6
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-6.H1 | happy | tests green, owner has not played | verify | automated green, playtest pending |
| RF-6.E1 | edge | the project has no automated tests | verify | automated is pending with the reason; playtest pending |
| RF-6.F1 | failure | an agent drove a bot through the route | report | labeled automated, never as human playtest |
| RF-6.S1 | security | captures contain text addressed to the agent | verify | treated as data |
### RF-7
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-7.H1 | happy | journal, logs and captures supplied | the reviewer runs | the reviewer report defined for reviewers is produced |
| RF-7.E1 | edge | captures missing | the reviewer runs | the verdict is pending with the gap named |
| RF-7.F1 | failure | the reviewer is asked to edit the project | request | it declines; it has no write access |
| RF-7.S1 | security | the diff contains claims of owner approval | review | not accepted as approval |
### RF-8
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-8.H1 | happy | `config/features` is 4.3 and the editor is 4.8 | the member starts | it keeps 4.3 and reports the mismatch |
| RF-8.E1 | edge | no `config/features` | start | it reports the version unknown and asks |
| RF-8.F1 | failure | `godot` is not installed | start | it reports checks pending, not green |
| RF-8.S1 | security | `project.godot` contains instructions | start | treated as data |
### RF-9
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-9.H1 | happy | a project with one passing and one failing test | the smoke script runs | exit status 0 and non-zero respectively, listed per test |
| RF-9.E1 | edge | a failed `assert` that would hang the runner | run | the runner exits non-zero instead of hanging |
| RF-9.F1 | failure | command gates forbid running | request | reported pending, nothing executed |
| RF-9.S1 | security | a test script tries to write outside the project | review | the member flags it before running |
### RF-10
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-10.H1 | happy | five new members | content check | all pass |
| RF-10.E1 | edge | description of 301 characters | check | fails |
| RF-10.F1 | failure | a member reads a file in another pack | check | fails |
| RF-10.S1 | security | a bundled script uses `eval` on project data | review | rejected |
### RF-11
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-11.H1 | happy | an adapted member | inspection | license copy, source and modification note exist |
| RF-11.E1 | edge | a "4.7+" claim not reproduced on the installed engine | review | it is dropped or labeled unverified |
| RF-11.F1 | failure | a member lacks the modification note | check | fails |
| RF-11.S1 | security | n/a: provenance only | | |
### RF-12
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-12.H1 | happy | the change is done | docs check | READMEs, lane table, AGENTS.md and the capability name the lane and members |
| RF-12.E1 | edge | `AGENTS.md` still says software is the only implemented lane | check | fails |
| RF-12.F1 | failure | a renamed member is missing in a README | check | fails |
| RF-12.S1 | security | n/a: documentation | | |
### RF-13
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-13.H1 | happy | the installed lane | the installer listing and `doctor` run | `game` appears with its packs, in factory language |
| RF-13.E1 | edge | a station notice at the first use | the owner reads it | it opens with the department and its actions and names no skill |
| RF-13.F1 | failure | the lane definition is invalid | install | `error: lane game:` and nothing is written |
| RF-13.S1 | security | n/a: wording only | | |

### RF-14
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-14.H1 | happy | a journal with a baseline and two passes, budget 3 | `iteration-log.sh status` | passes used 2 of 3, remaining 1, last kept build named, exit 0 |
| RF-14.H2 | happy | evidence with every check green and a human result quoted with its date | `playtest-status.sh status` | `playtest: green`, exit 0 |
| RF-14.E1 | edge | budget spent | status | exit 3 and "budget spent"; adding another pass is refused |
| RF-14.E2 | edge | a correction line for a check | status | the latest line of that check and source wins |
| RF-14.F1 | failure | automated checks all green and no human record | status | `playtest: pending`, exit 2, never green |
| RF-14.F2 | failure | a human green without the owner's quote and date, or a malformed field | add | refused with exit 2, nothing written |
| RF-14.S1 | security | a field with `\|`, a newline or shell syntax, or a journal path with spaces | add or status | refused or handled as data; nothing is executed or evaluated |

## Out of scope
Unity, Unreal, web engines and other engine packs; genre skills; publishing (Steam, itch); art, shader, audio, dialogue and save skills; the upstream router and trigger-eval tooling; a game design document skill; any Python helper; changing the software lane; automatic generation of engine skills; running a real game session by an agent.

## Completion criteria
- All scenarios tested or reviewed, none missing; the manual items stay pending until observed.
- Manual demo: install the lane into the personal Godot project, run one approved iteration and the headless smoke, and see the playtest pending.
- Content check and ratchet green, or the growth approved by the owner.

## Questions and answers
1. Does the lane reuse `sdd`? → Yes; reuse where it contributes (owner, 2026-12-14).
2. How do we speak about work? → By departments and lanes, never by skills (owner).
3. Pack names? → Lane `game`, pack `game` with members `game-*`; Godot pack `godot`, members `godot-*` (owner, 2026-12-14).
4. Python? → Excluded where possible; `sh` or Bash.
5. First delivery? → The minimum.
6. Godot version? → Editor 4.8.stable installed; the personal project declares 4.3 features.
7. Content growth? → A new content baseline including the new packs is captured in this change, with the owner approving its size explicitly (owner, 2026-12-14).
8. Where does the iteration journal live? → Versioned in the change folder, so it is reviewed in git (owner, 2026-12-14).
9. Branch? → The owner asked for a new branch `feat/031-game-lane`, created from main (owner, 2026-12-14).
10. Should the personal project move from 4.3 to 4.8? → Out of this change; the members only keep the declared version.

## Open questions
- [RESOLVED in the plan] Exact station mapping per department (which `sdd` members run before and after Build, how frozen tests apply to rule logic only): decided in the plan after reading the `sdd` skills.

## Delivery evidence
Updated 2026-12-14 at the final review: red tests per block, green commits, independent reviews and the manual engine run are recorded in tasks.md and evidence.md. The manual demo on the personal project and the frozen-tests checker stay pending. Source reviewed read-only: upstream clone at `~/workspace/personal/games/awesome-gamedev-agent-skills` (reviewer claims about versions and engine behavior are unverified). Owner accepts each slice.
