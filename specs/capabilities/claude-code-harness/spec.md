# Capability — Opt-in harness for Claude Code, Codex and OpenCode

> Status: current · Owner repo: rigorkit · DoD: normal

## Context and goal
Agents drift from the project's rules unless something outside the model enforces them. For Claude Code and Codex, rigorkit can add two hooks to a project's `.claude/settings.json`: one that checks the project's rules when the turn ends, and one that refuses a few commands before they run. For OpenCode it adds three permission deny rules. It is opt-in and reversible.

## Users / actors
- The owner of a project using Claude Code who runs `install.sh --harness`.
- Claude Code and Codex, which run the hooks through `rigorkit script harness-hook`; OpenCode, which applies its own permission rules.

## Current contracts
- RF-1: `install.sh --project <dir> --agent claude --harness` (node required) merges one Stop hook (120 s) and one PreToolUse hook on `Bash` (10 s) into `.claude/settings.json`, keeping every user setting; running again changes nothing when current, replaces an older or edited rigorkit entry, keeps the first `.rigorkit.bak` and never replaces it. Permission rules are out of scope. (025)
- RF-2: `--uninstall-harness` removes only rigorkit's hooks, also from a group shared with a user hook; `--dry-run` shows the change and writes nothing. Global scope, a non-Claude agent and combinations the installer would ignore are refused; with packs the settings are validated before anything is written. Invalid, BOM, commented or empty settings, `.claude` as a file and links leaving the project are refused with one `error:` line; links inside the project are written through; writes are atomic. (025)
- RF-3: `harness-hook stop` runs `rules-check` (80 s) in the session folder: any blocker keeps the agent working with the findings as the reason (cut to 60 lines); after three blocks in a session it releases with a "blockers remain" notice and stays released until a clean run resets the count; exit 2 and warnings only show a one-line notice. It also shows one line per active change (`spec-status`, archived ones excluded) and blocks when tasks are done but the spec is not approved: only a `Status:`/`Estado:` value that records an approval (approved, accepted, authorised and their Spanish forms) or starts with a later state (in construction, implemented, validated, delivered, done, archived, frozen, current) counts; negated values, drafts, unknown values, an unfilled `draft | approved` and a spec with no status line do not. (025, fix 2026-12)
- RF-4: `harness-hook pretool` refuses with exit 2 and one line that never echoes the command: `git push`, `git merge`, `git stash`; `--no-verify` or `-n` on a commit unless its first `-m` message starts with `test(red)`; raw test runners (named `test-summary`), build, lint and `tsc` (named `first-error`), `git log`, `diff`, `status` (named `git-compact`) and recursive `grep`/`rg` not fed by a pipe (named `code-context`). The command is read like a shell reads it (quotes, chains, subshells, substitutions, heredocs, comments, wrappers, `sh -c`, `eval`, `find -exec`); commands run through `rigorkit script` are allowed but their inner git is still judged, also behind `sh -c`, `eval`, `xargs` or `find -exec`. (025, fix 2026-12)
- RF-5: Any internal error, invalid input or another tool ends with exit 0 and never blocks the agent. Refusals steer; they are not a security boundary (aliases, `echo "git push" | sh` and `ssh host git push` escape). (025)

- RF-6: `--harness --agent codex` (project scope) merges the same Stop and `Bash` PreToolUse entries into `.codex/hooks.json` with the same merge, backup and refusal rules as RF-1 and RF-2; the installer prints that Codex loads project hooks only for a trusted project reviewed in `/hooks` (also in `--dry-run`) and, when `.codex/config.toml` has a `[hooks` table, that Codex will load both. `harness-hook` answers Codex-shaped input as it does Claude's. (026)
- RF-7: `--harness --agent opencode` needs OpenCode 2.x (`opencode --version`; 1.x, missing or unreadable is refused) and appends `git push *`, `git merge *` and `git stash *` deny rules (`action: shell`) to `permissions` of `opencode.json` (or the existing `opencode.jsonc`), keeping everything else; a file with comments, invalid JSON or a `permissions` that is not a list is refused. It prints that OpenCode does not enforce the end-of-turn check, tool steering and the `--no-verify` exception. Rules are recognized by exact equality, so removal also takes a user's identical rule. (026)
- RF-8: With several agents every file is validated first and all are staged before any is renamed, so a refusal or a write failure leaves every agent unwritten; Cursor gets one `cursor: no harness` line; only entries whose command runs our script with plain arguments count as ours. (026)

## Scenario coverage
`tools/test/025-harness-*.test.mjs` (87 tests) and `026-harness-*.test.mjs` (44 tests). Codex and OpenCode were not run: tests use fixtures built from their docs and a fake `opencode`; the manual demos were not run.

## Out of scope
- Cursor and a git pre-commit hook; Codex rules files; OpenCode plugins, end-of-turn gate and tool steering; OpenCode 1.x.
- `npm run test:unit` style scripts, permission `deny` rules, and the `systemMessage` display on Stop (unverified).

## Verification references
- `specs/archive/025-claude-code-harness/` and `specs/archive/026-codex-opencode-harness/` (spec, plan, tasks, freeze.md with the amendments, closure.md); `packs/core/README.md` §Opt-in harness for Claude Code.
