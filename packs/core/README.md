# core — Project process and token economy
Project initialization/context skills, plus always-on reading/reply rules and reusable command-output helpers. Some ideas reference [caveman](https://github.com/juliusbrussee/caveman); its skills are not copied.

Lane: none. `core` provides shared project capabilities and global rules, not a work-type process. Software and game are the implemented lanes. The configured vault is available at every station, but consulted by relevant topic/decision only. Reuse unchanged evidence; revisit affected sources when code or scope changes. Helpers do not authorize browser, Docker, e2e or other commands outside the approved test boundary.

| Item | Purpose |
|---|---|
| [core-init](skills/core-init/SKILL.md) | Interview and propose project initialization/adoption; local minimal template, approval before writes |
| [core-context](skills/core-context/SKILL.md) | Reference: read relevant configuration, department duties and capability gaps; no writes or dispatch |
| rules.md | Brief replies, scoped reads, filtered output, file state; at most 300 estimated tokens per turn |
| test-summary <cmd> | Run tests; failing names with expected, received and location, summary and exit code only; full log in $TMPDIR |
| first-error <cmd> | First error with context; also accepts stdin |
| json-peek <file> [depth] [path] | JSON keys/types/array lengths, not a dump; jq with python3 fallback |
| git-compact <log\|diff\|status> [args] | Read-only git: one line per commit, stat + hunk headers (`--full` for the diff), short status; truncated with a per-run full log in $TMPDIR; refuses write/exec options; repository config runs nothing |
| code-context find <symbol> [path] | Literal whole-word search with rg (must be installed) and its default ignore rules. One path:line[,line...] row per file, no source text. Defaults to the current directory. |
| rules-check [--base <ref>] | Mechanical rule check of the project: one line per finding (`severity rule file:line message`, introduced or pre-existing), then a Summary line. Without `--base` at most 50 findings are listed, blockers first, and the rest are counted by rule. Exit 0 no blocker, 1 a blocker, 2 could not run (one `rules-check:` line: no engine, no rules, not a Git repository or an engine error). Reads only; used by the SDD callers before the architecture and frontend reviewers |
| verify <tests\|trace\|scenarios> [args] | SDD checks (frozen tests, branch trace, scenario coverage) run by DevBooster 2.1.0 or newer; reads only; exit 0 passed, 1 failed, 2 could not check (never a pass) |
| harness-hook pretool\|stop | The two hooks (Claude Code and Codex) written by `rigorkit install --harness`; not meant to be run by hand. `pretool` reads a Bash call and refuses `git push`/`merge`/`stash`, `--no-verify` outside a `test(red)` commit and raw test, build, lint, typecheck (suffixed scripts such as `test:api`, `next build` and `playwright test` included), git-read and recursive-search commands, naming the tool to use (exit 2, one line): `devbooster run <task>` when the project declares it in `.devbooster/config.yaml`, else `test-summary`/`first-error`. `stop` runs `rules-check` and the status of the active changes at the end of a turn: blockers (or tasks marked done in a change whose spec `Status:` is not approval or a later state) keep the agent working, three retries per session, then it finishes with a notice |
| git-activity --since <date> [--until] [--authors] [--close] [--no-fetch] <repo>... | Commits per change ID (SDD convention: `type(<id>):`, first word after `test(red\|green\|amend):`) as TSV, `--close` lists `[close]` commits with Outcome/Validation; coverage line, exit 3 if a path was not read |
| spec-status [repo] | `id state tasks` per SDD change in `specs/changes/` and `specs/archive/` (defined, in-progress, implemented, validated, archived, archived-unvalidated). Completed active changes use validation.md, or the exact Validation: done line in tasks.md for a spec marked Artifacts: spec+tasks. |
| deferred add\|list\|clear | Work the owner defers during a change: one line per item in `<git-common-dir>/rigorkit/deferred.md` (shared by worktrees, never committed); `list` as TSV with a count; `clear --first <n> --yes` keeps items added later |

## Install
Skills may be installed per project or globally. For a software project:
```bash
./install.sh --pack core,sdd --agent claude,codex,opencode --project ~/code/my-repo
```
Ask the agent for core-init; it proposes `.rigorkit/project.yaml` and an optional AGENTS diff before writes. Configuration-only never calls sdd-init. Full initialization offers software setup/adoption under their existing gates. No prompts lane/parser/workflow runtime or automatic installation is shipped. Missing context skill/config evidence is reported, not silently interpreted as approval.

Rules and helpers remain global only: personal preferences must not enter shared repo instructions. The one-line installer offers to install only the rules; the same is available later with `--rules-only` (global scope only, no skills or agents):
```bash
rigorkit install --pack core --agent claude,codex,opencode --global --rules-only --dry-run
```
(Preview with `--dry-run`, then run it again without it. `CODEX_HOME`, when set, must be an absolute path.) To skip the one-line installer's offer, answer `n` or set `RIGORKIT_NO_RULES` to any non-empty value.
```bash
./install.sh --pack core --agent claude,codex,opencode --global --dry-run
./install.sh --pack core --agent claude,codex,opencode --global
```
Rules: Claude ~/.claude/CLAUDE.md; Codex ~/.codex/AGENTS.md (or $CODEX_HOME/AGENTS.md); OpenCode ~/.config/opencode/AGENTS.md. Cursor has no global file: the installer prints the rendered block to paste in Settings → Rules → User Rules. When DevBooster advertises compatibility, the official git-compact and code-context helpers delegate there; their local implementations remain available as fallbacks. Custom overrides keep priority.

Scripts are not copied: the rules call them with `'<clone>/bin/rigorkit' script <name>`, custom scripts in ~/.rigorkit/custom/scripts first. Scripts already in ~/.local/share/rigorkit/scripts/ from 0.1.0 are left as they are.

Only the block between `<!-- rigorkit:core:start -->` and `<!-- rigorkit:core:end -->` is replaced, or appended when absent; reinstall never duplicates it. Outside content stays intact. Before the first change an existing file is saved as `<file>.rigorkit.bak`, which is never replaced; later changes save the previous content as `<file>.rigorkit.bak.last` (both with the original mode). The file is replaced by rename, so an interrupted write leaves it whole; --dry-run shows diff without writes.
Remove only rule blocks, with backups: `./install.sh --uninstall-rules --agent claude,codex,opencode`. Compare real-feature usage before/after using Claude Code /cost or OpenCode session usage.

## Opt-in harness for Claude Code, Codex and OpenCode
`rigorkit install --harness --agent claude --project <dir>` adds two hooks to `<dir>/.claude/settings.json` so the rules hold without the agent remembering them: the end-of-turn gate (the project's mechanical rules plus the status of the active changes) and the before-tool refusals. Nothing is written without the option; your own settings are kept, the first `settings.json.rigorkit.bak` is never replaced, an invalid file or the global scope is refused, and `--dry-run` shows the change. `rigorkit install --uninstall-harness --agent claude --project <dir>` removes only those hooks. The entries run `$HOME/.rigorkit/bin/rigorkit`, so a committed file works for every teammate; a missing rigorkit or a failing hook never blocks the agent. Claude Code holds committed hooks until each person accepts the folder's workspace trust, and `claude -p` runs them without asking. The refusals steer, they are not a security boundary: an obfuscated command can still run. Needs node.

The end-of-turn hook also blocks a final answer whose shell block asks you to run a test or build command, so the agent runs it itself; `git`, search and e2e commands are left to you.

### Codex and OpenCode
`rigorkit install --harness --agent codex --project <dir>` writes the same two hooks to `<dir>/.codex/hooks.json`, run by the same `harness-hook`. Codex loads project hooks only for a trusted project, and you must review them in `/hooks`; editing them asks for a new review. A `[hooks]` table in `.codex/config.toml` is loaded too, and the installer says so. The tool name `Bash` and the hook input come from the Codex docs and are confirmed only by a live run.

`rigorkit install --harness --agent opencode --project <dir>` needs OpenCode 2.x (`opencode --version`) and appends three deny rules (`git push *`, `git merge *`, `git stash *`) to `permissions` in `<dir>/opencode.json` (or an existing `opencode.jsonc`); a file with comments, an invalid file or a `permissions` that is not a list is refused. The last matching rule wins, so these also override an earlier allow of yours for the same command. What OpenCode does not enforce here: the end-of-turn check, tool steering and the `--no-verify` exception; an instruction in `AGENTS.md` is the only guard for those. `--agent claude,codex,opencode` writes all of them or none; Cursor has no harness. `--uninstall-harness` removes only rigorkit's hooks and the three identical rules; a rule of yours that is exactly the same would go too.

## Terminal output
The Rigorkit CLI adds semantic colors only to terminal destinations, independently for stdout and stderr. Set a non-empty `NO_COLOR` or `TERM=dumb` to disable them; agents with pseudoterminals use `NO_COLOR=1`. `rigorkit script` leaves each helper's output and environment conventions to the helper itself. Core rules and generated or installed content contain no added styling.
