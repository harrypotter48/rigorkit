# Closure — 025-claude-code-harness
> Date: 2026-12-01 · Owner accepted 2026-12-01 ("Aceptada, archivar") · Branch `feat/025-claude-code-harness`, not merged, no push.

## Outcome
`install.sh --harness` adds an opt-in end-of-turn rule check and before-command refusals to a project's Claude Code settings; `--uninstall-harness` removes them. HU-19 is done. Current behavior lives in the capability `claude-code-harness`.

## Validation
- Full suite: 848 tests, 844 pass, 0 fail, 2 todo/skipped. Scenario checker: 72; branch trace against `07ccc95`: PASS; content ratchet: no pack grew; `generate-man --check` PASS; `install.sh --dry-run` in `--project` and `--global`: nothing written. Frozen boundary by hash in freeze.md (AMEND-025-A, owner-approved).
- Independent read-only review: 3 high, 6 medium and several low findings, verified and fixed in `de74fdc`.
- Not run: manual demo with real Claude Code (trust prompt, `systemMessage` on Stop).

## Deferred
- `npm run test:unit` / `yarn test:e2e` are not refused; residual bypasses (aliases, pipes into `sh`, `ssh`).
- RF-12.F1 owner decision: a spec with no status line blocks the end of the turn; the alternative is to only inform.

## Follow-ups
- HU-20 (Codex and OpenCode) stays proposed.
- Learnings proposed only; none written.
