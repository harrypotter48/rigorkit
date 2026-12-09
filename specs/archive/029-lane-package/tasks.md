# Tasks — 029-lane-package
## Resume state
Stage: Verify (Build done; owner delegated gates with "sigue autónomo", 2026-12-09) · Approvals: spec approved by the owner 2026-12-09; plan and tasks approved under that delegation, to be confirmed at acceptance.
Authorized blocks: B1, B2, B3, B4 · Current block: none · Current task: none.
Pending/blockers: none · Next step: owner acceptance of the slice.
Review stations: conformance review (sdd-reviewer) after B4 · Approval decision: pending.
References: specs/changes/029-lane-package/spec.md, plan.md.
Dependencies checked: record twins, fixture clone list, `rigorkit-global-record`/`project-record` writers (`install.sh:227`, `lib/scan.sh:195`, `lib/update.sh:485`).
Freeze: base = the docs commit of this change; red hash recorded at T1.

## Functional blocks
### B1 — The lane is declared and validated (RF-1, RF-2, RF-5)
Tasks: T1, T2, T3 · Depends on: none.
Done when: RF-1, RF-2, RF-5 tests green; the README table equals the definition.
Read: spec RF-1, RF-2, RF-5; plan algorithms; `packs/sdd/README.md:52-60`.
Preserve: pack and station names, stage table, record format.
Verify: `node --test tools/test/029-lane.test.mjs`, existing install tests.
Reviewers: sdd-reviewer.
- [x] T1. Write `tools/test/029-lane.test.mjs` for all RF scenarios and add `lanes` to the fixture clone list; confirm intended red; freeze. (RF-1..RF-9) [test · rigorkit]
- [x] T2. Create `lanes/software/lane.yaml` from the README table. (RF-1, RF-2) [config · rigorkit]
- [x] T3. Add `lib/lane.sh` (find, parse, validate). (RF-5) [shell · rigorkit]

### B2 — Install by lane (RF-3, RF-4, RF-6)
Tasks: T4, T5 · Depends on: B1.
Done when: RF-3, RF-4, RF-6 tests green; `--pack` regression tests green.
Read: spec RF-3, RF-4, RF-6; `install.sh` option parsing, `--list`, `rec_write`; `lib/common.sh:52`.
Preserve: `--pack` behavior and output, record twins, dry-run writes nothing.
Verify: new tests, `tools/test/008-*`, `010-*`, `015-*`, `017-*`, `022-*`.
Reviewers: sdd-reviewer.
- [x] T4. `--lane` in `install.sh` with validation before any write, custom lanes, lanes first in `--list`. (RF-3, RF-4, RF-5, RF-6) [shell · rigorkit]
- [x] T5. `lane` record line: `record_valid` twins and `rec_write`. (RF-3) [shell · rigorkit]

### B3 — A project without a lane, and `lane set` (RF-7, RF-8)
Tasks: T6, T7 · Depends on: B1.
Done when: RF-7, RF-8 tests green; `generate-man --check` passes.
Read: spec RF-7, RF-8; `lib/doctor.sh`; `bin/rigorkit`; `tools/generate-man.mjs`.
Preserve: `doctor` read-only guarantee and exit status.
Verify: new tests, `tools/test/018-doctor.test.mjs`, `generate-man --check`.
Reviewers: sdd-reviewer.
- [x] T6. `rigorkit lane set` with diff and confirmation; help and man page. (RF-8) [shell · rigorkit]
- [x] T7. `doctor` notice and custom lane shadow. (RF-6, RF-7) [shell · rigorkit]

### B4 — The language of the factory (RF-2, RF-9)
Tasks: T8 · Depends on: B2, B3.
Done when: RF-9 tests green; content measurement within baseline; full suite green.
Read: spec RF-9; `help/*.txt`; the output strings of `install.sh` and `lib/*.sh`.
Preserve: identifiers, file and folder names, record kinds.
Verify: full suite, `tools/measure-content.mjs`, `check-scenarios --strict`, `check-branch-trace`.
Reviewers: sdd-reviewer.
- [x] T8. Reword owner-visible texts to stations in help, `--list`, the closing note and README. (RF-2, RF-9) [docs · rigorkit]
      Deferred, not done: a README sentence naming `lane.yaml` (sdd is at 14520/14521 and the 028 test pins the sentence) and the changelog entry (written with the version bump at release).

Trace real dependencies; reuse valid evidence. No time-box/internal-task stops. Decisions/blockers/restricted checks→owner; [x] needs evidence, every commit approval. Final full spec/plan/diff/integration review; owner accepts each slice.
