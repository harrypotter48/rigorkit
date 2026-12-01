# Frozen test boundary — 024-reviewers-devbooster
> Status: frozen (all blocks) · Delegated by the owner: "sigue autónomo hasta que todo esté terminado" (2026-11-30) after approving the spec and the plan ("Aprobado, a construir", 2026-12-01). There was no separate reply approving the red; the red was observed by the agent.

- Confirmed base: `f2a972d775326b3f6dec888b1d65f7a6330065f4` (main, PR #26 merged).
- Approved red: `6c465cb88876182651dfa22f5b5966d389ea4c0f` (`test(red): 024-reviewers-devbooster B1..B5 ...`). Observed by the agent: 53 tests, 45 red and 8 passing as regression guards.
- The standard frozen checker is not applicable: `specs/constitution.md` declares no Test paths (it reports `Constitution does not declare Test paths`), as in change 022. The boundary below is checked by hash.

| Path | SHA-256 in approved red | Index and working tree |
|---|---|---|
| `tools/test/024-rules-check.test.mjs` | `50395697aaf16d5e709296363e750102b18fd68670cf8b4b180638cca6a466b4` | amended once, see below |

## Amendment AMEND-024-A — owner-approved 2026-12-01 ("Sí, AMEND-024-A")
- Commit `c90ee00` (`test(amend): 024-reviewers-devbooster AMEND-024-A add node to the test PATH`).
- Reason: the behavior tests ran `rules-check` with a reduced PATH that left out `node`, which the script needs; the defect was in the tests, not in the script. Two lines changed (the PATH of `run` and of `withEngine`); no assertion was touched.
- SHA-256 after the amendment: `6e88494e68ac78fc470e12467005c3274dd02196305228b1e64967b2914b12c5`, equal in the index and the working tree.

Immutable for the rest of the change; a further amendment needs a new owner-approved test(amend).

## Amendment AMEND-024-B — owner-approved 2026-12-01 ("Sí, AMEND-024-B")
- Commit `489269d` (`test(amend): 024-reviewers-devbooster AMEND-024-B tests for the review fixes`).
- Reason: 11 tests for the defects the independent review found and the agent fixed in non-test files (subdirectory, error line, HOME, strict fields, the `Exit:` line, reviewer, caller and skill text). Appended only: no line of the earlier file was removed or changed.
- SHA-256 after the amendment: `e4c47cf29d47f38b9d5b162004465986a96729aab6557bc30085ca1049b81246`.
