# Closure — 026-codex-opencode-harness
> Date: 2026-12-01 · Owner accepted 2026-12-01 ("Aceptada, archivar") · Branch `feat/026-codex-opencode-harness`, not merged, no push.

## Outcome
`install.sh --harness` now also covers Codex (the same two hooks in `.codex/hooks.json`, run by `harness-hook`) and OpenCode 2.x (three deny rules for `git push`, `git merge` and `git stash` in `opencode.json`); Cursor has none. Every file of every selected agent is validated and staged before any is written. HU-20 is done. Current behavior lives in the capability `claude-code-harness`.

## Validation
- Full suite: 892 tests, 888 pass, 0 fail, 2 skipped, 2 todo. Scenario checker: 40; branch trace against `07ccc95`: PASS; content ratchet: no pack grew; `generate-man --check` PASS; `install.sh --dry-run` in `--project` and `--global`: nothing written. Frozen boundary by hash in freeze.md (AMEND-026-A and AMEND-026-B, owner-approved).
- Independent read-only review: no high defect; 2 medium fixed in `bb595d9`, 2 low documented.
- Not run: manual demos with real Codex (not installed here) and with OpenCode 2.4.2.

## Deferred
- A live check that Codex's shell tool is named `Bash`, the trust and `/hooks` review, and that OpenCode applies the rules.
- JSON files are rewritten normalized (large integers, duplicate keys); both `opencode.json` and `opencode.jsonc` present edits only the `.json`.
- OpenCode has no end-of-turn check, tool steering or `--no-verify` exception.

## Follow-ups
- Git pre-commit hook as a common minimum, Cursor, Codex rules files and OpenCode plugins stay out of scope.
- Learnings proposed only; none written.
