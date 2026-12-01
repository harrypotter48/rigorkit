# Frozen test boundary — 026-codex-opencode-harness
> Status: frozen (B1..B4) · Delegated by the owner: "sigue autónomo hasta que todo esté terminado" after approving the spec and the plan ("Aprobada, al plan", "Aprobado, a construir", 2026-12-01). There was no separate reply approving the red; the red was observed by the agent.

- Confirmed base: `07ccc95c8fcc8396964f2db1a233cb821cbac4a4` (close of 024; 025 and its close are on this branch's history, not on main).
- Approved red: `fbe9de3bee988909d61711d43e4676a45d7f8e84` (`test(red): 026-codex-opencode-harness B1..B4 ...`). 42 tests: 33 red, 9 passing as regression guards.
- The standard frozen checker is not applicable: `specs/constitution.md` declares no Test paths, as in changes 022, 024 and 025. The boundary below is checked by hash.

| Path | SHA-256 in approved red | Now |
|---|---|---|
| `tools/test/026-harness-agents.test.mjs` | `597ca2482bd924c22220e2c85a43c541bd960214cacf3d213bf538b3f7a08421` | unchanged |
| `tools/test/026-harness-install.test.mjs` | `f2937eb41222e179766b40ce8f674fc02a3c78a354569dd72171eca837f740fb` | unchanged |
| `tools/test/026-harness-codex-hook.test.mjs` | `fe27a8bca51aa5103647e3cc4aa8a70d4deac61f463e74476afe0b0a3bef8101` | unchanged |

## Amendment AMEND-026-A — owner-approved 2026-12-01 ("Sí, AMEND-026-A")
- Commit `d0ae0cc`.
- Reason: Codex now has a harness, so two frozen tests of earlier changes changed on purpose. `tools/test/025-harness-settings.test.mjs` RF-3.F1 installs with `--agent cursor` (no harness) instead of `--agent codex`, and its title says "an agent that has a harness"; no other line changed. SHA-256 after: `e2df21c58d6290b41a6741ab22b48e7be3ea9a1eff887a242e898d13e9db3a37` (it was `b8d3cbc8a528f60b851e01ee89420532b2ae9a45574988aba4d00d5cafd871c1` in the red of 025). `tools/test/fixtures/021-terminal-colors/plain.json` pins `help install`; only that string changed. SHA-256 after: `5c6402b87664b6b695b6358f4e33c6e2f3b6e4ed144073f185914af801730241`.

## Amendment AMEND-026-B — owner-approved 2026-12-01 ("Sí, AMEND-026-B")
- Commit `5acd03a`.
- Reason: 2 tests for the defects the independent review found and the agent fixed in `bb595d9` (a write failure on one agent left the other files written; a user hook that only chains our command text was replaced or removed). New file `tools/test/026-harness-review.test.mjs`, SHA-256 `e86ba4a854f833e072d28de3df448de1613dcd1e4f925cb993e02936f48b0956`; no earlier assertion changed.

Immutable for the rest of the change; a further amendment needs a new owner-approved test(amend).
