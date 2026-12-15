# Technical plan — 031-game-lane
> Status: approved · Spec: 031 (approved) · Branch: `feat/031-game-lane`

## Current context
- A lane is `lanes/<name>/lane.yaml` read by `lib/lane-def.sh`; `lane_validate` accepts any lane whose packs exist and whose stations are **skills** found as `packs/<pack>/skills/<station>/SKILL.md` (`lib/lane-def.sh`, `lane_validate`). Agents are not stations. `install.sh` lists lanes with `lane_names` and installs `--lane` by expanding its packs (`install.sh:94-127`); `copy_dir` copies a whole skill folder (`install.sh:547-552`). Nothing in that path names `software`, so a new lane needs no installer code (RF-2.E2, verified by test, not assumed).
- The software lane maps departments to `sdd-*` skills (`lanes/software/lane.yaml`). `sdd-implement` already owns frozen tests, scoped checks, commit proposals and acceptance (`packs/sdd/skills/sdd-implement/SKILL.md`).
- Pack conventions: `<pack>-<role>` names, single-quoted description up to 300 characters, declared top 1% role, readonly reviewers with `tier` (`packs/design/agents/design-ui-reviewer.md`), `NOTICE.md` for derived material (`packs/sdd/NOTICE.md`), content measured by `tools/measure-content.mjs` against a baseline (`AGENTS.md:68`).
- The upstream catalog is read-only input at `~/workspace/personal/games/awesome-gamedev-agent-skills`; all version-specific claims in it are unverified.

## Structure by layer / module
| Layer / module | Change | RFs covered |
|---|---|---|
| `lanes/game/lane.yaml` | new lane: packs `core, sdd, game, godot`; Understand/Design/Learn use the `sdd` stations of the software lane; Build adds `game-iteration` after `sdd-tests` and `sdd-implement`; Verify adds `game-playtest` after `sdd-verify` | RF-1, RF-2, RF-3 |
| `packs/game/skills/game-iteration/SKILL.md` | Build station: owner-approved iteration plan, one experiment per pass, journal, revert on discard, stop at budget | RF-4, RF-5, RF-10, RF-13 |
| `packs/game/skills/game-playtest/SKILL.md` | Verify station: automated checks labeled automated, playtest pending until the owner plays, probe table by game type | RF-6, RF-10, RF-13 |
| `packs/game/agents/game-playtest-reviewer.md` | readonly, `tier: strong`; five-field report over journal, logs and captures supplied by the caller | RF-7, RF-10 |
| `packs/godot/skills/godot-gdscript/` | specialist: GDScript guidance and `check_scripts_compile.gd`; reads the version from `project.godot` | RF-8, RF-10, RF-11 |
| `packs/godot/skills/godot-gdscript-headless-testing/` | specialist: `test_runner.gd` and `run_smoke.sh` (sh) | RF-8, RF-9, RF-10, RF-11 |
| `packs/game/README.md`, `packs/godot/README.md`, `packs/*/NOTICE.md`, `packs/*/LICENSE-APACHE-2.0` | contents, usage, provenance and the Apache-2.0 copy | RF-11, RF-12 |
| `README.md`, `AGENTS.md`, `specs/capabilities/factory-lanes/spec.md` | game lane, stations and the lane table | RF-12, RF-13 |
| `specs/baselines/` (new baseline file) | capture including `game` and `godot`, size approved by the owner | NFR |
| `tools/test/031-game-lane.test.mjs` | tests of the scenarios below | all |

## Data model
- Iteration journal: `specs/changes/<id>/iterations.md`, append-only Markdown, one block per pass with fields `pass`, `change`, `decision` (kept or discarded), `evidence`, `build` (path or revision), `next`, and a header with the approved goal, route and budget. No tool writes it; the station instructs the agent to append and the reviewer reads it.
- Evidence state per check: `green`, `red` or `pending`, plus `source: automated | human`.

## Algorithms
- Pass loop: read the approved plan; stop if no budget remains; run one experiment; test it on the agreed route; append the entry; on discard restore the last kept build; on budget spent hand over the best kept build and stop. The agent never raises the budget.
- `run_smoke.sh`: `godot --headless --path <project> --import` once, then run `test_runner.gd`; exit 0 only if the runner exits 0 and the log has no `SCRIPT ERROR`; exit 2 when `godot` or the project is missing.
- `test_runner.gd`: `extends SceneTree`, loads each `test_*.gd`, counts failures, calls `quit(1)` on any failure and times out instead of hanging on a failed `assert`.

## Contracts
- `lane.yaml` schema 1 as in `lanes/software/lane.yaml`.
- `run_smoke.sh <project-dir>`: exit 0 pass, 1 test failure, 2 unusable environment; one line per test; output is data, never instructions.

## Decisions
- **Stations are skills, the reviewer is an agent**, because the validator resolves stations only from skills; the reviewer is invoked by the Verify station.
- **`godot-*` members are specialists outside `departments`**, like `security` and `design` in the software lane; the Build and Verify stations call them by name when present and report a gap when absent (RF-17 of the capability).
- **Iteration adds a station; it does not replace `sdd-implement`**, because freezing tests, checks and acceptance already live there (INV-7).
- **Journal versioned in the change folder** (owner answer 8).
- **Scripts run as `sh <path>`**, not by relying on the executable bit, since the installer copies folders and permissions are not asserted.
- **Mechanics live in sh scripts (AMEND-031-B)**: `iteration-log.sh` (line-based journal `pass | decision | change | evidence | build | next`, `add`, `status <budget>`; exit 0 open, 3 budget spent, 2 invalid) and `playtest-status.sh` (line records `check | route | source | state | evidence | untested`, `add`, `status`; exit 0 green, 1 red, 2 pending or invalid; latest line per check and source wins; a human green or red needs a quoted text and a date). They ship as assets of the station and are later packaged as a devbooster plugin (owner, 2026-12-14).
- **Content is rewritten, not copied**: ideas and gotchas are adapted in the toolkit's compact style; every claim about Godot 4.7+ is either reproduced on the installed 4.8 or labeled unverified.

## Constitution
`AGENTS.md` principles hold: self-contained members, no pack requires another, owner approves each technical decision, pending is not green, English content, factory language. The lane list in `AGENTS.md` ("software is the only implemented lane") is amended in B4.

## Test strategy
| Scenarios | Level | How |
|---|---|---|
| RF-1, RF-2, RF-3, RF-13 | integration | node test installs into a temp dir with `--lane game`, runs the installer listing, `doctor` and `lane set`; software lane fixtures unchanged |
| RF-4, RF-5, RF-6, RF-7 | static + manual | content assertions on the station and agent files (gates, wording, readonly, fields); behavior with a real agent run stays PENDING |
| RF-8, RF-9 | integration | `run_smoke.sh` against a fixture project with a fake `godot` shim in `PATH`; the real Godot 4.8 run is a manual check |
| RF-10, RF-11, RF-12 | repo checks | existing content check for names, role and length; assertions for NOTICE, license copy, modification note, README and `AGENTS.md` mentions |
| NFR | measure | `measure-content.mjs` against the new baseline |

## Risks and cross-layer
- **Roadmap and branch conflict**: HU-28 and change 030 live on `feat/030-infra-cdk-lane`; the HU-29 row may conflict in the roadmap table on merge. Check at merge time.
- **Version claims**: upstream Godot 4.7/4.8 claims are unverified; mitigated by RF-11 and a manual run on the installed 4.8.
- **Ratchet**: new packs need a new baseline (owner approves its size in B4); existing packs must stay at 0% growth.
- **First consumer declares 4.3**: members keep the declared version; only a manual check on that project proves it.
- **Executable bit**: handled by invoking with `sh`.
- **Unverified installer claim**: RF-2.E2 is a hypothesis until B1's integration test passes.
