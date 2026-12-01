# Tasks — 024-reviewers-devbooster
## Resume state
Stage: Verify · Approvals: spec approved 2026-11-30; plan, blocks and the RF-13/NFR-2 amendment approved 2026-12-01; AMEND-024-A and AMEND-024-B approved 2026-12-01.
Authorized blocks: B1-B5 · Current block: none · Current task: none (B1-B5 built).
Pending/blockers: owner acceptance of the slice · Next step: owner acceptance, then sdd-archive.
Review stations: independent read-only review done, findings fixed or deferred (spec Delivery evidence) · Approval decision: pending owner acceptance.
References: specs/changes/024-reviewers-devbooster/spec.md, plan.md; base `origin/main` f2a972d.
Dependencies checked: reviewers and skills only read by callers `sdd-implement` and `sdd-verify`; `tools/test/010-repo-checks.test.mjs`.
Freeze: see freeze.md (red `6c465cb`, amendments `c90ee00` and `489269d`).

## Functional blocks
### B1 — Entry point script (RF-3, RF-4, RF-5, RF-6)
Tasks: T1, T2, T3 · Depends on: none.
Done when: `rigorkit script rules-check` produces the compact output and the 0/1/2 contract in every scenario of RF-3 to RF-6.
Read: plan Algorithms and Contracts; `packs/core/scripts/code-context:4-9`.
Preserve: INV-1, INV-3, INV-4, INV-5, INV-6; the existing scripts.
Verify: tests of RF-3 to RF-6 with the fake engine; manual run with the real engine in a project with rules.
Reviewers: sdd-reviewer, architecture-reviewer.
- [x] T1. Write the red tests for RF-3 to RF-6 in `tools/test/024-rules-check.test.mjs`. (RF-3..RF-6) [test · rigorkit]
- [x] T2. Write `packs/core/scripts/rules-check`. (RF-3..RF-6) [script · rigorkit]
- [x] T3. Run the new tests and the existing script tests. (RF-3..RF-6) [verify · rigorkit]

### B2 — Callers supply the mechanical result (RF-1, RF-2)
Tasks: T4, T5 · Depends on: B1.
Done when: `sdd-implement` and `sdd-verify` tell the caller to run the script before the reviewers and to pass its output or notice, with no pack growth.
Read: plan Decisions; `sdd-implement/SKILL.md:10`, `sdd-verify/SKILL.md:8`.
Preserve: the existing frozen-test and branch-trace instructions.
Verify: static tests of RF-1 and RF-2; ratchet.
Reviewers: sdd-reviewer.
- [x] T4. Red static tests for RF-1 and RF-2. (RF-1, RF-2) [test · rigorkit]
- [x] T5. Edit the two skills replacing words, not adding. (RF-1, RF-2) [skill · rigorkit]

### B3 — Reviewers keep the semantic scope (RF-7, RF-8, RF-9, RF-10, RF-11)
Tasks: T6, T7, T8 · Depends on: B1.
Done when: both reviewers treat the mechanical input as the plan says, no longer list mechanical checks, and keep their semantic scope.
Read: spec RF-7 to RF-11; the two reviewer files.
Preserve: readonly, no git, top 1% role line, review/audit modes, output language rules.
Verify: static tests; manual review demo with and without the engine.
Reviewers: sdd-reviewer, architecture-reviewer.
- [x] T6. Red static tests for RF-7 to RF-11. (RF-7..RF-11) [test · rigorkit]
- [x] T7. Edit `architecture-reviewer.md`. (RF-7..RF-11) [agent · rigorkit]
- [x] T8. Edit `frontend-reviewer.md`. (RF-7..RF-11) [agent · rigorkit]

### B4 — Reference skills drop the mechanical content (RF-12)
Tasks: T9, T10, T11 · Depends on: none.
Done when: both skills keep only design guidance and point to the project's rules.
Read: spec RF-12; the two skill files.
Preserve: the "Type: reference" statement, the update notice line, the layer and where-it-goes guidance.
Verify: static tests; ratchet shows both packs shrink.
Reviewers: sdd-reviewer.
- [x] T9. Red static tests for RF-12. (RF-12) [test · rigorkit]
- [x] T10. Edit `architecture-boundaries/SKILL.md`. (RF-12) [skill · rigorkit]
- [x] T11. Edit `frontend-structure/SKILL.md`. (RF-12) [skill · rigorkit]

### B5 — Documentation and ratchet (RF-13)
Tasks: T12, T13, T14, T15, T16 · Depends on: B1, B2, B3, B4.
Done when: the four READMEs describe the script and the reduced scope and no pack grew.
Read: spec RF-13 and the plan's amendment; the four READMEs.
Preserve: README structure; generated website copies are not edited.
Verify: documentation check, `010-repo-checks.test.mjs`, ratchet, `install.sh --dry-run` in `--project` and `--global`.
Reviewers: sdd-reviewer.
- [x] T12. Red static tests for RF-13. (RF-13) [test · rigorkit]
- [x] T13. Update `packs/core`, `architecture`, `frontend` and `sdd` READMEs. (RF-13) [docs · rigorkit]
- [x] T14. Run `tools/test/010-repo-checks.test.mjs` and the full `node --test tools/test/*.test.mjs`. (RF-13) [verify · rigorkit]
- [x] T15. Run the content ratchet against `specs/archive/010-update/baseline.txt`. (RF-13) [verify · rigorkit]
- [x] T16. Run `install.sh --dry-run` in `--project` and `--global`. (RF-13) [verify · rigorkit]

Trace real dependencies; reuse valid evidence. Decisions/blockers/restricted checks go to the owner; [x] needs evidence, every commit approval. Final full spec/plan/diff/integration review; owner accepts each slice.
