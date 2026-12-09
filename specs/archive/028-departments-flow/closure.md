# Closure — 028-departments-flow
> Date: 2026-12-08 · Owner accepted 2026-12-08 ("acepta el slice y archiva") · Branch `feat/028-departments-flow`, not merged, no push.

## Outcome
The five departments (Understand, Design, Build, Verify, Learn) are now the visible flow. The global rules require every update to open with `Department · actions` and close with `result → next dept/approval`, and forbid labelling work by spec ID, stage number or skill name. The SDD README shows a Department on every stage and a software lane table (department → stations); `sdd-resume` reports the department first; the project template carries the same rule and format; a toolkit test fails if an SDD skill or agent does not declare its department.

## Validation
- Full suite: 957 tests, 953 pass, 0 fail, 2 skipped, 2 todo. Scenario checker: 20 scenarios; branch trace against `62d2aa0`: PASS; content measurement: sdd 14520 (baseline 14521), `rules.md` 273 tokens (rendered fits 300); `generate-man --check` PASS.
- Not run: independent read-only `sdd-reviewer` review (the owner reviewed the diff and the template regression was fixed in `8f01a20`); `check-frozen-tests` (no Test paths in the constitution); install dry runs beyond `--global`.

## Deferred
- The `CHANGELOG.md` section and `VERSION` bump for the release that ships this change.
- Wording trimmed to fit the content ratchet: core rules ("first use", "reopen"), template (`Learn=archive.`, `Verify=review/acceptance`), agents ("existing authority"), resume ("announce moves").
- Adopting projects keep the old template until `rigorkit update`.

## Follow-ups
- Cut the rigorkit release that ships 024 to 028.
- Learnings proposed only; none written.
