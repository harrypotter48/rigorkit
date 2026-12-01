# Capability — Opt-in harness for Claude Code

> Status: current · Owner repo: rigorkit · DoD: normal

## Context and goal
Agents drift from the project's rules unless something outside the model enforces them. For Claude Code, rigorkit can add two hooks to a project's `.claude/settings.json`: one that checks the project's rules when the turn ends, and one that refuses a few commands before they run. It is opt-in and reversible.

## Users / actors
- The owner of a project using Claude Code who runs `install.sh --harness`.
- Claude Code, which runs the hooks through `rigorkit script harness-hook`.

## Current contracts
- RF-1: `install.sh --project <dir> --agent claude --harness` (node required) merges one Stop hook (120 s) and one PreToolUse hook on `Bash` (10 s) into `.claude/settings.json`, keeping every user setting; running again changes nothing when current, replaces an older or edited rigorkit entry, keeps the first `.rigorkit.bak` and never replaces it. Permission rules are out of scope. (025)
- RF-2: `--uninstall-harness` removes only rigorkit's hooks, also from a group shared with a user hook; `--dry-run` shows the change and writes nothing. Global scope, a non-Claude agent and combinations the installer would ignore are refused; with packs the settings are validated before anything is written. Invalid, BOM, commented or empty settings, `.claude` as a file and links leaving the project are refused with one `error:` line; links inside the project are written through; writes are atomic. (025)
- RF-3: `harness-hook stop` runs `rules-check` (80 s) in the session folder: any blocker keeps the agent working with the findings as the reason (cut to 60 lines); after three blocks in a session it releases with a "blockers remain" notice and stays released until a clean run resets the count; exit 2 and warnings only show a one-line notice. It also shows one line per active change (`spec-status`, archived ones excluded) and blocks when tasks are done but the spec is not approved (draft, borrador, proposed or clarifying states; a spec with no status line counts as not approved). (025)
- RF-4: `harness-hook pretool` refuses with exit 2 and one line that never echoes the command: `git push`, `git merge`, `git stash`; `--no-verify` or `-n` on a commit unless its first `-m` message starts with `test(red)`; raw test runners (named `test-summary`), build, lint and `tsc` (named `first-error`), `git log`, `diff`, `status` (named `git-compact`) and recursive `grep`/`rg` not fed by a pipe (named `code-context`). The command is read like a shell reads it (quotes, chains, subshells, substitutions, heredocs, comments, wrappers, `sh -c`, `eval`, `find -exec`); commands run through `rigorkit script` are allowed but their inner git is still judged. (025)
- RF-5: Any internal error, invalid input or another tool ends with exit 0 and never blocks the agent. Refusals steer; they are not a security boundary (aliases, `echo "git push" | sh` and `ssh host git push` escape). (025)

## Scenario coverage
`tools/test/025-harness-settings.test.mjs`, `025-harness-pretool.test.mjs`, `025-harness-stop.test.mjs` and `025-harness-review.test.mjs`: 87 tests for 72 scenarios plus the review fixes. The hooks run inside real Claude Code only in a manual demo, which was not run.

## Out of scope
- Codex and OpenCode (HU-20) and a git pre-commit hook.
- `npm run test:unit` style scripts, permission `deny` rules, and the `systemMessage` display on Stop (unverified).

## Verification references
- `specs/archive/025-claude-code-harness/` (spec, plan, tasks, freeze.md with AMEND-025-A, closure.md); `packs/core/README.md` §Opt-in harness for Claude Code.
