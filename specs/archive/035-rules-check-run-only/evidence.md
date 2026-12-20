# Verification — rules-check ignores run-only DevBooster configs

Validated 2026-12-20. Base `16a3b66`, red `test(red)` of 035 (frozen file `tools/test/035-rules-check-run-only.test.mjs`), implementation `2ba63e8`. Owner accepted the slice.

- Red: 5 of 8 scenarios failed by assertion, 3 guards passed. After implementation all 8 pass; the 24 `rules-check` tests of 024 stay green.
- Full suite: 1151 pass, same 2 failures in `021-terminal-colors` as on the base.
- Run directly with the repository script, `rules-check` now prints `project has no mechanical rules` (exit 2); the copy installed in `~/.rigorkit` keeps the old behavior until the next install.
- Frozen test unchanged since its red commit. Ratchet unchanged. No independent reviewer available; manual check only. Pending, not green.
- Companion fix outside this repo: DevBooster `check` should accept a config without `rules:`.
