# Tasks — 028-departments-flow
## Resume state
Stage: Build (Design done; owner delegated gates with "sigue autónomo", 2026-12-08) · Approvals: spec/plan/tasks approved under that delegation, to be confirmed at acceptance.
Authorized blocks: B1, B2 · Current block: B1 · Current task: T1.
Pending/blockers: none · Next step: write the red test, commit `test(red)`.
Review stations: conformance review (sdd-reviewer) after B2 · Approval decision: pending.
References: specs/changes/028-departments-flow/spec.md, plan.md.
Dependencies checked: old Factory clause and README table consumers searched in `tools/test` at T3.
Freeze: base = the docs commit of this change; red hash recorded at T1.

## Functional blocks
### B1 — The rule is visible and always loaded (RF-1, RF-5)
Tasks: T1, T2, T3 · Depends on: none.
Done when: RF-1 and RF-5 tests green; the three texts say the same.
Read: spec RF-1, RF-5; plan structure rows for rules, AGENTS.md, template.
Preserve: gates, authority wording, the `rigorkit-rules` markers in `packs/core/rules.md`.
Verify: `node --test tools/test/028-departments.test.mjs`, existing rules tests.
Reviewers: sdd-reviewer.
- [ ] T1. Write `tools/test/028-departments.test.mjs` for RF-1..RF-5 scenarios; confirm intended red. (RF-1..RF-5) [test · rigorkit]
- [ ] T2. Rewrite the Factory clause in `packs/core/rules.md`, `AGENTS.md` and the init template with one wording. (RF-1, RF-5) [docs · rigorkit]
- [ ] T3. Search `tools/test` for tests tied to the old clause and keep them green. (RF-1) [test · rigorkit]

### B2 — The lane maps departments to stations (RF-2, RF-3, RF-4)
Tasks: T4, T5 · Depends on: B1.
Done when: RF-2, RF-3, RF-4 tests green; content measurement shows no pack above baseline; full suite green.
Read: spec RF-2..RF-4; README stage and station tables; resume and explain skills.
Preserve: stage numbers, skill and agent names, resume's list-and-ask behavior without an ID.
Verify: new test, full suite, `tools/measure-content.mjs`, `generate-man --check`.
Reviewers: sdd-reviewer.
- [ ] T4. Add the Department column and the software lane table to `packs/sdd/README.md`. (RF-2) [docs · rigorkit]
- [ ] T5. Make `sdd-resume` report department then stage and the next from the lane table; check `sdd-explain` wording. (RF-3, RF-4) [docs · rigorkit]

Trace real dependencies; reuse valid evidence. No time-box/internal-task stops. Decisions/blockers/restricted checks→owner; [x] needs evidence, every commit approval. Final full spec/plan/diff/integration review; owner accepts each slice.
