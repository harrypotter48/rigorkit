# Tasks — 031-game-lane
## Resume state
Stage: Verify (final review) · Approvals: spec, plan and tasks approved 2026-12-14; B1-B5 accepted by the owner; baseline and VERSION 0.11.0 decided by the owner 2026-12-14.
Authorized blocks: B1-B3 (accepted), B4 (T9-T11 done; T12 done: VERSION 0.11.0 decided by the owner 2026-12-14), B5 (accepted 2026-12-14) · Current block: B4 · Current task: final review.
Pending/blockers: frozen-tests checker cannot run (constitution declares no Test paths; pending, not green); manual demo on the personal Godot project (owner); final close and archive (owner); HU-29 roadmap status changes at close; merge conflict risk with HU-28 (branch feat/030-infra-cdk-lane).
Next step: final full review of spec, plan and diff, then owner closes the change.
Review stations: B1 review corrected (031-game-lane-review tests); B2 independent review 2026-12-14: needs changes (1 defect D1, 6 improvements) — D1, I1-I5 corrected and pinned by 031-game-playtest-review.test.mjs, I6 wording fixed in plan and tasks; untested: behavior with a real agent, install for non-claude agents. · Approval decision: pending owner. B3 independent review: needs changes (D1, D2, I1-I11) fixed in 05578e8, pinned by 031-godot-review.test.mjs. B4 and B5: B5 independent review needs changes (2 defects, 4 improvements) fixed in 6aeb2e2 and 208c5b5, pinned by 031-game-scripts-review.test.mjs. Final independent review: needs changes (D1 README pack table, D2 baseline path; I1-I5) fixed in the final-review commit, pinned by 031-final-review.test.mjs.
References: spec 031 (RF-1..RF-14, INV-1..INV-8), plan 031, upstream clone read-only.
Dependencies checked: `lib/lane-def.sh`, `install.sh`, `lanes/software/lane.yaml`, `packs/sdd` stations.
Freeze: base 24161af47ee1846056a8dbbd1be1f19949111eb2 · red 11874abcaac92a59003909ed4c8173c6e9970ceb · tests tools/test/031-game-lane.test.mjs (B1; later blocks add their own files). Amendment AMEND-031-A (c2d6e4a) approved by the owner 2026-12-14: RF-13.H1 declares the lane with lane set. Later blocks add their own files: 031-game-playtest (B2, red 30028c5), 031-godot (B3, red d908e9c), 031-provenance-docs (B4, red 7cbec25), 031-game-scripts (B5, AMEND-031-B adds RF-14 only, red b8060cb). Evidence of runs: evidence.md.
Evidence 2026-12-14 (macOS): `node --test tools/test/*.test.mjs` 1112 pass, 0 fail (4 not run); 031 suites: B1 34, B2 24, B3 30, B4 7, B5 21 scenarios; content ratchet 0.00% for every pack; manual engine runs in evidence.md. Commits: B1 3f049fc/5cc88f5, B2 dc2f1e4/a6c5736, B3 19eccff/05578e8, B4 bcbf650, B5 55fbf4f/6aeb2e2/208c5b5, baseline 01ecbd5, release c290c28.

## Functional blocks
### B1 — The game lane installs with its Build station (RF-1, RF-2, RF-3, RF-4, RF-5, RF-13)
Tasks: T1, T2, T3 · Depends on: none.
Done when: `install --lane game` installs, the listing and `doctor` show the lane in factory language, the software lane is unchanged, and `game-iteration` states the approved-plan loop and budget stop.
Read: spec RF-1..RF-5, RF-13, INV-1, INV-6, INV-7; plan structure rows for `lanes/game` and `game-iteration`.
Preserve: `lanes/software`, every `sdd-*` name and trigger.
Verify: scenarios RF-1.*, RF-2.*, RF-3.*, RF-4.*, RF-5.*, RF-13.*; software lane regression; content check.
Reviewers: sdd-reviewer.
- [x] T1. Write `tools/test/031-game-lane.test.mjs` for the lane scenarios (red). (RF-1, RF-2, RF-3, RF-13) [test · rigorkit]
- [x] T2. Create `lanes/game/lane.yaml` declaring `core, sdd, game` for now. (RF-1, RF-2) [lane · rigorkit]
- [x] T3. Create `packs/game/skills/game-iteration/SKILL.md` adapted from upstream with owner approval, budget, journal and revert. (RF-4, RF-5) [skill · rigorkit]

### B2 — Playtest evidence stays pending until a human plays (RF-6, RF-7)
Tasks: T4, T5 · Depends on: B1.
Done when: `game-playtest` labels automated vs human evidence and `game-playtest-reviewer` is readonly with the five-field report.
Read: spec RF-6, RF-7, INV-2; upstream `playtesting.md` (read-only).
Preserve: `sdd-verify` gates; reviewer contract of the capability (RF-9).
Verify: scenarios RF-6.*, RF-7.*; content check for agent prefix, role and readonly.
Reviewers: sdd-reviewer.
- [x] T4. Add tests for station and agent content (red). (RF-6, RF-7) [test · rigorkit]
- [x] T5. Create `game-playtest` and `game-playtest-reviewer`, and add `game-playtest` to Verify in the lane. (RF-6, RF-7) [skill, agent · rigorkit]

### B3 — Godot checks run in sh and respect the project version (RF-8, RF-9)
Tasks: T6, T7, T8 · Depends on: B1.
Done when: `run_smoke.sh` and `test_runner.gd` pass and fail correctly against a fixture with a fake `godot`, the members read `config/features`, and the lane declares `godot`.
Read: spec RF-8, RF-9, INV-4; plan algorithms; upstream Godot skills (read-only).
Preserve: no Python anywhere; no cross-pack paths.
Verify: scenarios RF-8.*, RF-9.*; manual run on the installed Godot 4.8 recorded in `evidence.md` (2026-12-14).
Reviewers: sdd-reviewer.
- [x] T6. Add fixture project, fake `godot` shim and tests for the scripts (red). (RF-8, RF-9) [test · rigorkit]
- [x] T7. Create `godot-gdscript` and `godot-gdscript-headless-testing` with their assets. (RF-8, RF-9) [skill · rigorkit]
- [x] T8. Add `godot` to the packs of the lane. (RF-1) [lane · rigorkit]

### B4 — Provenance, docs and baseline (RF-10, RF-11, RF-12, NFR)
Tasks: T9, T10, T11, T12 · Depends on: B1, B2, B3.
Done when: each new pack has NOTICE, license copy, README and modification notes; docs name the lane and members; a new baseline including the new packs is captured with the owner's approval of its size.
Read: spec RF-10..RF-12, INV-3; `packs/sdd/NOTICE.md`; `AGENTS.md:68`.
Preserve: existing packs at their baselines.
Verify: scenarios RF-10.*, RF-11.*, RF-12.*; `measure-content.mjs` against the new baseline.
Reviewers: sdd-reviewer.
- [x] T9. Add `NOTICE.md` and `LICENSE-APACHE-2.0` to `packs/game` and `packs/godot`, and modification notes in each adapted member. (RF-11) [docs · rigorkit]
- [x] T10. Write the pack READMEs, the lane table, and amend `README.md`, `AGENTS.md` and `specs/capabilities/factory-lanes/spec.md`. (RF-12, RF-13) [docs · rigorkit]
- [x] T11. Capture the new content baseline; owner approves its size. (NFR) [tool · rigorkit]
- [x] T12. Owner decides the VERSION bump for the release; do not bump without the owner. (NFR) [release · rigorkit]


### B5 — Mechanics in scripts (RF-14, AMEND-031-B)
Tasks: T13, T14, T15 · Depends on: B1, B2 · Runs before T11 and T12 so the baseline is captured on the final sizes.
Done when: both scripts exist as assets of their stations with tests; the stations call them and no longer describe counting, formatting or state judgment by hand; frozen B1/B2 tests are amended only where an owner-approved amendment says so.
Read: spec RF-14, INV-2, INV-7; the two station texts.
Preserve: owner-only approval and human result rules, which stay in the station text.
Verify: scenarios RF-14.*; all 031 suites; the content ratchet is measured after T15.
Reviewers: sdd-reviewer.
- [x] T13. Tests (red) for `iteration-log.sh` and `playtest-status.sh`. (RF-14) [test · rigorkit]
- [x] T14. Implement both scripts as assets of `game-iteration` and `game-playtest`. (RF-14) [script · rigorkit]
- [x] T15. Make the stations call the scripts and drop the hand-run mechanics; amend frozen wording tests only with owner approval. (RF-14) [skill · rigorkit]

Trace real dependencies; reuse valid evidence. No time-box/internal-task stops. Decisions/blockers/restricted checks→owner; [x] needs evidence, every commit approval. Final full spec/plan/diff/integration review; owner accepts each slice.
