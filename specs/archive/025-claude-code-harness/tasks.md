# Tasks — 025-claude-code-harness
## Resume state
Stage: Verify · Approvals: spec approved by the owner 2026-12-01; plan, blocks and the RF-1 amendment approved 2026-12-01.
Authorized blocks: B1-B5 · Current block: none · Current task: T16 (manual demo).
Pending/blockers: none · Next step: full suite evidence, owner acceptance.
Review stations: none yet · Approval decision: pending.
References: specs/changes/025-claude-code-harness/spec.md, plan.md; base `feat/024-reviewers-devbooster` (HU-18 not yet on main).
Dependencies checked: `rules-check` (change 024), `spec-status`, the install fixtures used by tests 010, 015, 017 and 022.
Freeze: see freeze.md (red `18071fc`, AMEND-025-A `2870f42`).

## Functional blocks
### B1 — Settings merge tool (RF-1, RF-2, RF-3, RF-4, RF-5, RF-6)
Tasks: T1, T2, T3 · Depends on: none.
Done when: the tool adds, updates and removes only rigorkit's entries and refuses what the spec says, in every scenario of RF-1 to RF-6.
Read: plan Algorithms (apply, remove) and Data model.
Preserve: INV-1, INV-2, INV-6; nothing else in the settings file.
Verify: tests of RF-1 to RF-6; manual run on a copy of a real settings file.
Reviewers: sdd-reviewer, architecture-reviewer.
- [x] T1. Red tests for RF-1 to RF-6 in `tools/test/025-harness-settings.test.mjs`. (RF-1..RF-6) [test · rigorkit]
- [x] T2. Write `lib/harness-settings.mjs`. (RF-1..RF-6) [tool · rigorkit]
- [x] T3. Run the new tests. (RF-1..RF-6) [verify · rigorkit]

### B2 — Installer options (RF-1, RF-3, RF-4, RF-5, RF-6)
Tasks: T4, T5, T6 · Depends on: B1.
Done when: `rigorkit install --harness` and `--uninstall-harness` work end to end in project scope, refuse global scope and a missing Claude agent, and an install without the option leaves the settings byte-identical.
Read: `install.sh:70-110`, `bin/rigorkit`, `help/install.txt`.
Preserve: every existing option and output; install, update, scan and doctor tests.
Verify: new installer tests; full suite; `--dry-run` in `--project` and `--global`; `tools/generate-man.mjs --check`.
Reviewers: sdd-reviewer, architecture-reviewer.
- [x] T4. Red tests for the installer wiring. (RF-1, RF-3..RF-6) [test · rigorkit]
- [x] T5. Wire the options in `install.sh`, `bin/rigorkit` and `help/install.txt`; regenerate the man page. (RF-1, RF-3..RF-6) [installer · rigorkit]
- [x] T6. Run the installer tests and the dry runs in both scopes. (RF-1, RF-3..RF-6) [verify · rigorkit]

### B3 — Before-tool refusals and steering (RF-13, RF-14, RF-15, RF-16, RF-17, RF-18)
Tasks: T7, T8, T9 · Depends on: none.
Done when: `harness-hook pretool` refuses and allows exactly as the scenarios say, never echoes the command, and any internal error ends with exit 0.
Read: plan Algorithms (pretool); spec RF-13 to RF-18.
Preserve: INV-3, INV-4, INV-5, INV-7.
Verify: tests of RF-13 to RF-18; timing against NFR-2.
Reviewers: sdd-reviewer, architecture-reviewer.
- [x] T7. Red tests for RF-13 to RF-18 in `tools/test/025-harness-pretool.test.mjs`. (RF-13..RF-18) [test · rigorkit]
- [x] T8. Write the `pretool` mode of `packs/core/scripts/harness-hook`. (RF-13..RF-18) [script · rigorkit]
- [x] T9. Run the new tests and measure the latency. (RF-13..RF-18) [verify · rigorkit]

### B4 — End-of-turn gate and status (RF-7, RF-8, RF-9, RF-10, RF-11, RF-12)
Tasks: T10, T11, T12 · Depends on: B3 (same executable), change 024.
Done when: `harness-hook stop` blocks, counts three retries, releases with a notice, informs and shows the active changes as the scenarios say.
Read: plan Algorithms (stop); `packs/core/scripts/rules-check`; `spec-status`.
Preserve: INV-3, INV-5, INV-7.
Verify: tests of RF-7 to RF-12; timing against NFR-1.
Reviewers: sdd-reviewer, architecture-reviewer.
- [x] T10. Red tests for RF-7 to RF-12 in `tools/test/025-harness-stop.test.mjs`. (RF-7..RF-12) [test · rigorkit]
- [x] T11. Write the `stop` mode of `harness-hook`. (RF-7..RF-12) [script · rigorkit]
- [x] T12. Run the new tests and measure the latency. (RF-7..RF-12) [verify · rigorkit]

### B5 — Documentation, checks and demo (RF-1)
Tasks: T13, T14, T15, T16 · Depends on: B1 to B4.
Done when: the docs describe the option, the hooks, the trust note and the removal; the standard checks pass; the demo is recorded or its absence is.
Read: `packs/core/README.md`, `help/*.txt`.
Preserve: README structure; the content ratchet (no skill or agent text changes).
Verify: full suite, content ratchet, `--dry-run` in both scopes, `generate-man --check`, manual demo in a throwaway project.
Reviewers: sdd-reviewer.
- [x] T13. Update `packs/core/README.md` and the help text. (RF-1) [docs · rigorkit]
- [x] T14. Run the full suite and the content ratchet. (all) [verify · rigorkit]
- [x] T15. Run `install.sh --dry-run` in `--project` and `--global`, and `generate-man.mjs --check`. (RF-1) [verify · rigorkit]
- [ ] T16. Manual demo in a throwaway project, or record that it was not run. (all) [verify · rigorkit]

Trace real dependencies; reuse valid evidence. No time-box/internal-task stops. Decisions/blockers/restricted checks→owner; [x] needs evidence, every commit approval. Final full spec/plan/diff/integration review; owner accepts each slice.
