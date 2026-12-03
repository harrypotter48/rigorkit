# Technical plan — 026-codex-opencode-harness
## Current context
- `lib/harness-settings.mjs` (change 025, node, 139 lines) merges and removes rigorkit's two hook entries in `.claude/settings.json`: `locate` (containment and links), `load` (parse and validate), `write` (backup once, atomic), `apply`, `remove`. `install.sh:117-136` wires `--harness` (project scope, Claude agent required, packs validated first with `apply --dry-run`) and `:536` runs it at the end.
- `packs/core/scripts/harness-hook` (025) reads the hook JSON from stdin, judges `tool_name == Bash`, and answers with exit 2 plus a stderr line (pretool) or JSON `{"decision":"block","reason":…}` / `{"systemMessage":…}` (stop).
- Codex, from the official docs read on 2026-12-01 by a research agent (not run here: `codex` is not installed): hooks in `<repo>/.codex/hooks.json` with the same `{"hooks":{"Event":[{"matcher":…,"hooks":[{"type":"command","command":…,"timeout":…}]}]}}` shape; stdin JSON with `session_id`, `cwd`, `hook_event_name`, `tool_name`, `tool_input`, `stop_hook_active`; deny with exit 2 and stderr, block a stop with `decision:"block"`; project hooks load only for a trusted project and after the user reviews them in `/hooks`; a `[hooks]` table in `.codex/config.toml` is loaded too.
- OpenCode 2.x, same source (installed here: 2.4.2): project `opencode.json` or `opencode.jsonc`, key `permissions`, an array of `{action, resource, effect}`; last matching rule wins; `git push *` also matches the bare command; shell chains are split per subcommand. The 1.x syntax (`permission.bash`) is not read.
- Tests that touch the installer: `tools/test/025-harness-settings.test.mjs` (B2 part) and the 021 fixture `tools/test/fixtures/021-terminal-colors/plain.json` (pins `help install`).

## Structure by layer / module
| Layer / module | Change | RFs covered |
|---|---|---|
| `lib/harness-settings.mjs` | Takes `--agents claude,codex,opencode` (default `claude`, so 025's calls are unchanged). A planning step reads and validates every target and computes its next content; a write step runs only if all targets passed. Targets: Claude (`.claude/settings.json`), Codex (`.codex/hooks.json`, same entries, same merge code), OpenCode (`opencode.json` or `opencode.jsonc`, three deny rules, version read from `opencode --version`). `remove` mirrors it | RF-1, RF-2, RF-5, RF-6, RF-7, RF-8 |
| `install.sh`, `help/install.txt`, `man/man1/rigorkit.1` | `--harness` accepts claude, codex, opencode (Cursor gets one line); the agent list goes to the tool; prints the Codex trust note and the OpenCode gap line from fixed text; usage and man page | RF-3, RF-8, RF-9, RF-10 |
| `packs/core/scripts/harness-hook` | No change expected; Codex-shaped inputs are pinned by tests. If a test shows a difference, the hook is adjusted in B3 | RF-4 |
| `packs/core/README.md` | Per-agent table, trust note, gaps | RF-10 |
| `tools/test/026-harness-agents.test.mjs`, `026-harness-install.test.mjs`, `026-harness-codex-hook.test.mjs` (new) | Behavior tests per block | all |

## Data model
Codex entries: the same two objects as in 025, written to `.codex/hooks.json`; recognized by the command text `rigorkit script harness-hook`. OpenCode rules, appended to `permissions` in this order, recognized by exact equality (the schema has no marker field):
```json
{ "permissions": [
  { "action": "shell", "resource": "git push *",  "effect": "deny" },
  { "action": "shell", "resource": "git merge *", "effect": "deny" },
  { "action": "shell", "resource": "git stash *", "effect": "deny" } ] }
```

## Algorithms
```
harness-settings apply|remove --project DIR --agents LIST [--dry-run]
  targets = for each agent in LIST (claude, codex, opencode):
    locate(target)  -> path inside the project, links resolved and contained, folder-is-a-file refused
    load(target)    -> parse JSON object; shape checks (hooks lists, permissions array)
    opencode only   -> version = `opencode --version` (fixed command); major < 2 or unreadable or missing -> refuse
    next(target)    -> claude/codex: owned groups replaced by the current ones; opencode: missing rules appended
  if any target refused: print one `error:` line, write nothing for any target            (RF-2, RF-6, RF-8.F1)
  dry-run: print per target what would change, stop
  write each changed target: backup once, temp file, rename (as in 025)
  remove: claude/codex drop owned hooks; opencode drops entries equal to the three rules; empty containers pruned
```
`install.sh`: `agents_for_harness` keeps claude, codex and opencode from `--agent`; refuses when none remains ("needs claude, codex or opencode") and prints `cursor: no harness` when Cursor is selected. After a write it prints the Codex trust note once when Codex was selected, and the OpenCode gap line when OpenCode was written. With packs, `apply --dry-run` runs first so a refusal precedes any write.

## Contracts
- `rigorkit install --harness --project DIR --agent claude,codex,opencode [--dry-run]` and `--uninstall-harness` with the same agents; refusals exit 1 with one `error:` line.
- Tool: `node lib/harness-settings.mjs apply|remove --project DIR [--agents LIST] [--dry-run]`.
- Fixed texts: the Codex trust note and the OpenCode gap line (no file content in them, INV-6).

## Decisions
- One tool with targets over one tool per agent: the merge, containment, backup and atomic-write code is shared and the all-or-nothing validation (RF-8) needs one planning step.
- Codex reuses `harness-hook` over a Codex-specific script: the docs describe the same stdin and exit protocol; tests pin it, the demo confirms it.
- OpenCode gets deny rules only: the docs do not describe a stop event or a plugin block; the gap line says so.
- Ownership of OpenCode rules by exact equality: there is no documented marker field and an unknown field could be rejected; a user's identical rule is removed with ours (stated in the spec).
- `opencode.jsonc` is used only if it is the file that exists; comments make it invalid for our parser and are refused rather than rewritten.
- Rules are appended at the end: the docs say the last match wins, so the denies also override an earlier user allow for the same command; stated in the help.
- Default `--agents claude` keeps every 025 call and test unchanged.

## Constitution
`specs/constitution.md` language en. Changes to `install.sh` need `--dry-run` in `--project` and `--global`; the help text changes, so the man page is regenerated and checked. No skill or agent text changes, so the content ratchet stays at 0%.

## Test strategy
- B1: temporary projects; a fake `opencode` script on PATH printing a version; every RF-1, RF-2, RF-5, RF-6, RF-7 and RF-8 scenario at tool level, including byte-identity on a second run, the backup, links, invalid JSON, 1.x, missing binary and an all-or-nothing refusal.
- B2: the install fixtures run `install.sh --harness` with each agent and the combination, the notes, Cursor, `--dry-run`, an install without the option.
- B3: the hook is fed Codex-shaped JSON built from the docs for `Stop` and `PreToolUse`.
- Not testable here: that Codex or OpenCode honor the files, the trust and `/hooks` review, and the real name of Codex's shell tool. Covered by the manual demo, recorded as not run if it is not.

## Existing tests that change (need an owner-approved test(amend), not applied yet)
- `025-harness-settings.test.mjs` RF-3.F1 installs `--agent codex` and expects a refusal; with this change Codex is accepted, so the test must use an agent without a harness (`cursor`).
- The 021 fixture `plain.json` pins `help install`, which gains the Codex and OpenCode text.

## Risks and cross-layer
- A wrong rule file in a project: parse before write, backup, atomic rename, all-or-nothing validation.
- The Codex tool name may not be `Bash`: the pretool hook would never fire; found only in the demo, stated in the spec.
- OpenCode 2.x docs may differ from the installed version: the test uses a fake binary; the demo uses the installed 2.4.2.
- Existing tests that run `install.sh` (010, 015, 017, 022, 025): rerun the full suite after B2.
