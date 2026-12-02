# Tasks — 027-devbooster-latest
## Resume state
Stage: Verify · Approvals: spec approved by the owner 2026-12-02 ("Aprobada, al plan"); plan, blocks B1-B4 approved 2026-12-02 ("Aprobado, a construir").
Authorized blocks: B1-B4 · Current block: none · Current task: T13 (real install).
Pending/blockers: none · Next step: real install by the owner, then acceptance.
Review stations: none yet · Approval decision: pending.
References: specs/changes/027-devbooster-latest/spec.md, plan.md; base `feat/026-codex-opencode-harness` (HU-18 to HU-20 not yet on main); DevBooster `v1.1.0` is released (commit `a45b466`).
Dependencies checked: `lib/devbooster.sh`, `install.sh`, `lib/update.sh`, `lib/doctor.sh`, `lib/common.sh` (`conf`), the update fixtures (`update-fixture.mjs`), the 021 help fixture.
Freeze: see freeze.md (red `3d2ad2d`, AMEND-027-A `50f4249`, AMEND-027-B `f51aa00`, AMEND-027-C `45a453f`).

## Functional blocks
### B1 — Resolver and installer script (RF-1 to RF-5, RF-8, RF-9)
Tasks: T1, T2, T3 · Depends on: none.
Done when: `lib/devbooster.sh` chooses, checks, installs, records and refuses as the scenarios say, from a local bare remote, and a failure always leaves the previous install.
Read: plan Algorithms and Data model; `lib/devbooster.sh`.
Preserve: INV-1 to INV-4; the launcher and the link in `~/.local/bin`.
Verify: tests of the listed RFs.
Reviewers: sdd-reviewer, architecture-reviewer.
- [x] T1. Red tests in `tools/test/027-devbooster-resolve.test.mjs`. (RF-1..RF-5, RF-8, RF-9) [test · rigorkit]
- [x] T2. Rewrite `lib/devbooster.sh`. (same) [script · rigorkit]
- [x] T3. Run the new tests. (same) [verify · rigorkit]

### B2 — Option in install and update (RF-7, RF-8, RF-9)
Tasks: T4, T5, T6 · Depends on: B1.
Done when: `--devbooster-version` works in `install --with-devbooster` and `update`, is validated, survives the phase 1 to phase 2 hand-over, and dry runs make no network call.
Read: `install.sh:555-562`, `lib/update.sh:160-170`, `:563-590`, `bin/rigorkit`.
Preserve: every existing option and output; update, scan and doctor tests.
Verify: new wiring tests; full suite; `--dry-run` in both scopes.
Reviewers: sdd-reviewer, architecture-reviewer.
- [x] T4. Red tests in `tools/test/027-devbooster-wiring.test.mjs`. (RF-7..RF-9) [test · rigorkit]
- [x] T5. Wire the option in `install.sh`, `lib/update.sh` and `bin/rigorkit`. (RF-7..RF-9) [installer · rigorkit]
- [x] T6. Run the wiring tests and the dry runs. (same) [verify · rigorkit]

### B3 — New-major notice (RF-6)
Tasks: T7, T8, T9 · Depends on: B1, B2.
Done when: `update` and `doctor` print one line for a higher major from the note on disk, nothing when there is none, and never raw remote text.
Read: `lib/doctor.sh`, `lib/update.sh` phase 2.
Preserve: doctor stays read-only and offline; its exit codes.
Verify: tests of RF-6; doctor tests.
Reviewers: sdd-reviewer.
- [x] T7. Red tests (in `027-devbooster-wiring.test.mjs`). (RF-6) [test · rigorkit]
- [x] T8. Print the line in `update` and `doctor`. (RF-6) [script · rigorkit]
- [x] T9. Run the tests and the doctor suite. (RF-6) [verify · rigorkit]

### B4 — Documentation, checks and manual run (RF-10)
Tasks: T10, T11, T12, T13 · Depends on: B1 to B3.
Done when: help, man page, README and changelog describe the policy, the option, the notices, the mirror key and the trust, with no SSH wording; the standard checks pass; the manual run is recorded or its absence is.
Verify: full suite, `--dry-run` in both scopes, `generate-man --check`, real install from the public repository.
Reviewers: sdd-reviewer.
- [x] T10. Update `help/install.txt`, `help/update.txt`, the man page and `README.md` (the CHANGELOG section is written when the release is cut, as in 024 to 026); tests in `027-devbooster-docs.test.mjs`. (RF-10) [docs · rigorkit]
- [x] T11. Run the full suite and the content ratchet. (all) [verify · rigorkit]
- [x] T12. Run `install.sh --dry-run` in both scopes and `generate-man.mjs --check`. (RF-10) [verify · rigorkit]
- [ ] T13. Real install from the public repository on the owner's machine, or record that it was not run. (all) [verify · rigorkit]

Trace real dependencies; reuse valid evidence. No time-box/internal-task stops. Decisions/blockers/restricted checks→owner; [x] needs evidence, every commit approval. Final full spec/plan/diff/integration review; owner accepts each slice.
