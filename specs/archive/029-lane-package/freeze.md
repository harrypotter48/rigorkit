# Frozen test boundary — 029-lane-package
> Status: frozen (B1..B4) · Delegated by the owner: "aprobado sigue autonomo" (2026-12-09).

- Confirmed base: `b5982ba` (docs of this change: spec, plan, tasks), on `feat/029-lane-package`, not merged. The branch trace is checked against this base.
- Approved red: `763de1d` (`test(red): 029-lane-package B1..B4 ...`). 35 tests: 29 red (behavioral), 6 regression guards.
- The standard frozen checker is not applicable: `specs/constitution.md` declares no Test paths. The boundary is checked by hash.
- The test builds its own clone copy with `lanes/` instead of editing the shared fixtures.

| Path | SHA-256 in approved red | Now |
|---|---|---|
| `tools/test/029-lane.test.mjs` | `22b099706aa5b96895bb91bfa1baa243c97670dba9dce39ec861380ee28faa83` | unchanged |

## Amendments to older frozen tests
AMEND-029-A (`test(amend):` commit): the owner-approved RF-4 and RF-9 change the command list, `--list` and the closing note, so `008-rigorkit-cli` (command list, twice via `010-repo-checks`), `008-rigorkit-install` (0.1.0 baseline comparisons, normalized for the new wording) and `tools/test/fixtures/021-terminal-colors/plain.json` (help references of `doctor`, `install`, `update`, root) were updated. No `029-lane.test.mjs` assertion changed.
