# Tasks — 026-codex-opencode-harness
## Resume state
Stage: Verify · Approvals: spec approved by the owner 2026-12-01 ("Aprobada, al plan"); plan, blocks B1-B4 approved 2026-12-01 ("Aprobado, a construir").
Authorized blocks: B1-B4 · Current block: none · Current task: T12 (manual demo).
Pending/blockers: none · Next step: owner acceptance.
Review stations: none yet · Approval decision: pending.
References: specs/changes/026-codex-opencode-harness/spec.md, plan.md; base `feat/025-claude-code-harness` (HU-18 and HU-19 not yet on main).
Dependencies checked: `lib/harness-settings.mjs`, `harness-hook`, the install fixtures of tests 010, 015, 017, 022 and 025, the 021 help fixture.
Freeze: see freeze.md (red `fbe9de3`, AMEND-026-A `d0ae0cc`, AMEND-026-B `5acd03a`).

## Functional blocks
### B1 — Settings tool for Codex and OpenCode (RF-1, RF-2, RF-5, RF-6, RF-7, RF-8)
Tasks: T1, T2, T3 · Depends on: none.
Done when: the tool adds, updates and removes rigorkit's Codex hooks and the three OpenCode rules, refuses what the spec says and writes nothing for any agent when one is refused.
Read: plan Algorithms and Data model; `lib/harness-settings.mjs`.
Preserve: INV-2, INV-4, INV-5; every 025 call and test.
Verify: tests of the listed RFs.
Reviewers: sdd-reviewer, architecture-reviewer.
- [x] T1. Red tests in `tools/test/026-harness-agents.test.mjs`. (RF-1, RF-2, RF-5..RF-8) [test · rigorkit]
- [x] T2. Extend `lib/harness-settings.mjs`. (RF-1, RF-2, RF-5..RF-8) [tool · rigorkit]
- [x] T3. Run the new tests and the 025 settings tests. (same) [verify · rigorkit]

### B2 — Installer wiring and notes (RF-3, RF-7, RF-8, RF-9)
Tasks: T4, T5, T6 · Depends on: B1.
Done when: `--harness` and `--uninstall-harness` work end to end for the three agents and their combination, the notes print as specified, Cursor gets one line, and an install without the option writes nothing.
Read: `install.sh:117-136` and `:536`.
Preserve: every existing option and output; install, update, scan and doctor tests.
Verify: new installer tests; full suite; `--dry-run` in both scopes.
Reviewers: sdd-reviewer, architecture-reviewer.
- [x] T4. Red tests in `tools/test/026-harness-install.test.mjs`. (RF-3, RF-7..RF-9) [test · rigorkit]
- [x] T5. Wire the agents and the notes in `install.sh`. (RF-3, RF-7..RF-9) [installer · rigorkit]
- [x] T6. Run the installer tests and the dry runs. (same) [verify · rigorkit]

### B3 — Codex-shaped hook inputs (RF-4)
Tasks: T7, T8 · Depends on: none.
Done when: inputs built from the Codex docs get the same decisions as for Claude Code.
Preserve: INV-5.
Verify: tests of RF-4.
Reviewers: sdd-reviewer.
- [x] T7. Tests in `tools/test/026-harness-codex-hook.test.mjs`; adjust `harness-hook` only if one shows a difference. (RF-4) [test · rigorkit]
- [x] T8. Run the new tests and the 025 hook tests. (RF-4) [verify · rigorkit]

### B4 — Documentation, checks and demo (RF-10)
Tasks: T9, T10, T11, T12 · Depends on: B1 to B3.
Done when: the help, man page and core README describe the options, the trust note and the gaps; the standard checks pass; the demo is recorded or its absence is.
Verify: full suite, content ratchet, `--dry-run` in both scopes, `generate-man --check`, demo with Codex and OpenCode.
Reviewers: sdd-reviewer.
- [x] T9. Update `help/install.txt`, the man page and `packs/core/README.md`. (RF-10) [docs · rigorkit]
- [x] T10. Run the full suite and the content ratchet. (all) [verify · rigorkit]
- [x] T11. Run `install.sh --dry-run` in both scopes and `generate-man.mjs --check`. (RF-10) [verify · rigorkit]
- [ ] T12. Manual demo with Codex and OpenCode, or record that it was not run. (all) [verify · rigorkit]

Trace real dependencies; reuse valid evidence. No time-box/internal-task stops. Decisions/blockers/restricted checks→owner; [x] needs evidence, every commit approval. Final full spec/plan/diff/integration review; owner accepts each slice.
