# Frozen test boundary — 025-claude-code-harness
> Status: frozen (B1..B4) · Delegated by the owner: "sigue autónomo hasta que todo esté terminado" after approving the spec and the plan ("Aprobada, al plan", "Aprobado, a construir", 2026-12-01). There was no separate reply approving the red; the red was observed by the agent.

- Confirmed base: `07ccc95c8fcc8396964f2db1a233cb821cbac4a4` (close of 024, on branch `feat/024-reviewers-devbooster`; not yet on main).
- Approved red: `18071fca7360100dc562fc4a103ec8e6a8f3c997` (`test(red): 025-claude-code-harness B1..B4 ...`). 70 tests observed red by the agent.
- The standard frozen checker is not applicable: `specs/constitution.md` declares no Test paths, as in changes 022 and 024. The boundary below is checked by hash.

| Path | SHA-256 in approved red | Now |
|---|---|---|
| `tools/test/025-harness-settings.test.mjs` | `b8d3cbc8a528f60b851e01ee89420532b2ae9a45574988aba4d00d5cafd871c1` | unchanged |
| `tools/test/025-harness-pretool.test.mjs` | `f50a4aa2f10ba72cc9a837ab4c9e16e4fb7b7af0e6d1b56da98c2126edc6097a` | unchanged |
| `tools/test/025-harness-stop.test.mjs` | `dd9ba6e2d0ddbc53e619270fe9919d2fe27f8976866e84677da1a8b3b268aaa7` | unchanged |

## Amendment AMEND-025-A — owner-approved 2026-12-01 ("apruebo el amend")
- Commit `2870f42` (`test(amend): 025-claude-code-harness AMEND-025-A ...`).
- Reason 1: `tools/test/fixtures/021-terminal-colors/plain.json` pins the text of `rigorkit help install`; the new `--harness` and `--uninstall-harness` lines changed it (same case as AMEND-4 of 022). Only the `help.install` string changed.
- Reason 2: new file `tools/test/025-harness-review.test.mjs` with 17 tests for the defects the independent review found in B1..B4 and the agent fixed in `de74fdc`. No assertion of the three original files changed.
- SHA-256 of the new file: `095d7c35feca893155722a3f31e082085bbe7adbc24362e0e45d71460dec1ccf`.

Immutable for the rest of the change; a further amendment needs a new owner-approved test(amend).
