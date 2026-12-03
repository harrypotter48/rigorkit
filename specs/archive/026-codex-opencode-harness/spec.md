# Spec 026 — Harness for Codex and OpenCode
> Status: approved · Tier: story · DoD: normal · Owner repo: rigorkit · Affected repos: rigorkit
> Origin: HU-20 — extend the opt-in harness (change 025) to the parts of Codex and OpenCode that can enforce it, and record what each tool cannot do.

## Context and goal
Change 025 added hooks for Claude Code. Two other tools remain. Their docs (read on 2026-12-01 by two research agents; not tested live) say: Codex has the same hook events and the same stdin JSON and exit-code protocol as Claude Code, read from `.codex/hooks.json`, only for a trusted project whose hooks the user reviewed in `/hooks`. OpenCode 2.x has shell `permissions` with `deny` in `opencode.json`, but its docs do not describe an end-of-turn event, a bash input shape or a way to block from a plugin, and its deny rules carry neither exceptions nor a message. This change implements the supported part for each tool with the least new code and records the rest as known gaps.

## Users / actors
- The owner of a project who opts in with `--harness` and selects Codex or OpenCode.
- A teammate who opens the project in Codex or OpenCode.
- The agent working in the project.
- The installer and `harness-hook` from change 025.

## User stories
- H1: As an owner using Codex I want the same end-of-turn rule gate and refusals as in Claude Code, from the same script.
- H2: As an owner using OpenCode I want `git push`, `git merge` and `git stash` denied by its own permission rules.
- H3: As an owner I want to know what each tool cannot enforce, instead of assuming parity.
- H4: As an owner I want one option to add and remove the harness for every selected agent.

## Acceptance
`install.sh --project P --agent claude,codex,opencode --harness` writes the Claude settings (025), `P/.codex/hooks.json` with rigorkit's Stop and PreToolUse hooks, and three deny rules in the project's OpenCode config; prints the Codex trust note and the gaps; running it again changes nothing; `--uninstall-harness` removes only rigorkit's entries; a refused file or an unsupported OpenCode version writes nothing at all. A Codex-shaped hook call gets the same decisions as a Claude Code call.

## Invariants
- INV-1: Without `--harness` the installer never creates or changes any harness file.
- INV-2: Every write keeps all keys and entries the user had, keeps one backup of the original and never overwrites a file it cannot parse; all files of all selected agents are validated before the first is written.
- INV-3: Nothing here runs the network, modifies project files outside the harness files, or builds commands from file contents.
- INV-4: Everything added is recognizable as rigorkit's so it can be updated or removed without touching the rest.
- INV-5: The behavior of the Claude Code harness (change 025) does not change.
- INV-6: The notices never contain raw control characters from file contents.

## Functional requirements (EARS)
### Codex
- RF-1: WHEN `--harness` runs for a project with the Codex agent, THE SYSTEM SHALL merge into `<project>/.codex/hooks.json` rigorkit's Stop hook (120 s) and its PreToolUse hook on `Bash` (10 s), running `harness-hook stop` and `harness-hook pretool`, creating the file when missing, keeping the user's entries, keeping one backup of an existing file, leaving a current file byte-identical and replacing only its own outdated or edited entries.
- RF-2: IF `.codex/hooks.json` is not a valid JSON object, `.codex` is not a folder, a link leaves the project, or the scope is global, THEN THE SYSTEM SHALL refuse with one error naming the reason and write nothing for any agent.
- RF-3: WHEN the Codex part runs (also with `--dry-run`), THE SYSTEM SHALL print one note that Codex loads project hooks only for a trusted project, that the user must review them in `/hooks`, and that a later change of the hooks needs a new review; and, when `.codex/config.toml` has a `[hooks` table, a line that Codex will load both.
- RF-4: WHEN `harness-hook` receives the JSON Codex sends for `Stop` and for `PreToolUse` on `Bash`, THE SYSTEM SHALL give the same decisions and outputs as for Claude Code (change 025).
### OpenCode
- RF-5: WHEN `--harness` runs for a project with the OpenCode agent and OpenCode reports a major version of 2 or more, THE SYSTEM SHALL append to `permissions` of the project's `opencode.json` (or `opencode.jsonc` when that is the file that exists) the rules `{action: shell, resource: "git push *" | "git merge *" | "git stash *", effect: deny}`, creating the file when missing, keeping everything else, keeping one backup of an existing file and leaving a file that already has the three rules byte-identical.
- RF-6: IF OpenCode is not installed, its version cannot be read or is below 2, the config is not valid JSON, has comments, or has a `permissions` that is not an array, THEN THE SYSTEM SHALL refuse with one error naming the reason and write nothing for any agent.
### Both
- RF-7: WHEN `--uninstall-harness` runs, THE SYSTEM SHALL remove only rigorkit's Codex hook entries and the three exact OpenCode deny rules, keeping every other key and entry; with `--dry-run` it shows the removal and writes nothing.
- RF-8: WHEN `--harness` runs with Cursor selected, THE SYSTEM SHALL print one line that Cursor has no harness and continue with the other agents; WHEN it runs with any agent combination, THE SYSTEM SHALL validate every file first and write none if one is refused.
- RF-9: WHEN `--harness` completes for OpenCode, THE SYSTEM SHALL print one line naming what OpenCode does not enforce (end-of-turn check, tool steering, the `--no-verify` exception) so the owner does not assume parity.
- RF-10: THE SYSTEM SHALL describe in `help install`, the man page and `packs/core/README.md` the options by agent, the trust note, the deny rules and the gaps of each tool.

## Non-functional requirements
- None new: the hooks are those of change 025 and keep its NFR-1 and NFR-2.

## Test scenarios
### RF-1
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | a project with an existing `.codex/hooks.json` with a user hook | install with `--harness --agent codex` | the Stop and the `Bash` PreToolUse entries are added, the user hook is intact, a backup exists |
| RF-1.E1 | edge | no `.codex` folder | the same | the folder and file are created with only rigorkit's entries; running again leaves them byte-identical |
| RF-1.F1 | failure | an outdated or edited rigorkit entry | run again | only that entry is replaced and reported, never duplicated |
| RF-1.S1 | security | the user's own hook on the same event | install and uninstall | it is kept, in place and unedited |
### RF-2
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-2.H1 | happy | `.codex/hooks.json` is not valid JSON | install | refused with the reason, file untouched |
| RF-2.E1 | edge | global scope requested | install | refused, nothing written |
| RF-2.F1 | failure | `.codex` is a file | install | one clean error, nothing changed |
| RF-2.S1 | security | `.codex/hooks.json` links outside the project | install | refused, the target is untouched |
### RF-3
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-3.H1 | happy | a Codex install | it finishes | the output has the trust note once |
| RF-3.E1 | edge | `--dry-run` | the same | the note is printed and nothing is written |
| RF-3.F1 | failure | `.codex/config.toml` has a `[hooks` table | install | the "Codex will load both" line is printed and the install still succeeds |
| RF-3.S | n/a — the note has fixed text and takes nothing from files | | | |
### RF-4
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-4.H1 | happy | a Codex `PreToolUse` input for `Bash` with `git push` | the hook runs | exit 2 and a one-line refusal, as for Claude Code |
| RF-4.E1 | edge | a Codex `Stop` input with a blocker | the hook runs | `decision: block` with the findings, as for Claude Code |
| RF-4.F1 | failure | a Codex input with fields the hook does not know | the hook runs | it ends with exit 0 |
| RF-4.S1 | security | a Codex `PreToolUse` input for a tool other than `Bash` | the hook runs | exit 0, nothing judged |
### RF-5
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-5.H1 | happy | OpenCode 2.x and a config with other keys | install with `--agent opencode` | the three deny rules are appended to `permissions`, the other keys are intact, a backup exists |
| RF-5.E1 | edge | no config file | the same | `opencode.json` is created with only the rules; running again leaves it byte-identical |
| RF-5.F1 | failure | the config exists as `opencode.jsonc` without comments | the same | that file is used, not a second one |
| RF-5.S1 | security | the user's own allow rules in `permissions` | install | they stay in place and unedited |
### RF-6
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-6.H1 | happy | `opencode --version` reports 1.x | install | refused with the version, nothing written |
| RF-6.E1 | edge | OpenCode is not installed or prints no version | install | refused with the reason, nothing written |
| RF-6.F1 | failure | the config has comments or is not valid JSON | install | refused, file untouched |
| RF-6.S1 | security | `permissions` is an object, not an array | install | refused, file untouched |
### RF-7
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-7.H1 | happy | both agents installed with the harness | `--uninstall-harness` | rigorkit's Codex entries and the three rules are gone, every other entry stays |
| RF-7.E1 | edge | nothing installed | the same | "nothing to remove", nothing written |
| RF-7.F1 | failure | `--dry-run` | the same | the removal is shown and nothing is written |
| RF-7.S1 | security | the user has their own, different `git push` rule | the same | it is kept; only an identical rule is removed |
### RF-8
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-8.H1 | happy | `--agent claude,codex,opencode` | install | the three files are written and each reports |
| RF-8.E1 | edge | `--agent cursor,codex` | install | one line says Cursor has no harness; Codex is done |
| RF-8.F1 | failure | Codex file valid, OpenCode config refused | install | nothing is written for any agent |
| RF-8.S1 | security | install without `--harness` | any agent | no harness file is created or changed |
### RF-9
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-9.H1 | happy | an OpenCode install | it finishes | one line names the three gaps |
| RF-9.E1 | edge | only Codex selected | install | the line is not printed |
| RF-9.F1 | failure | OpenCode refused | install | the line is not printed, the refusal is |
| RF-9.S | n/a — fixed text | | | |
### RF-10
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-10.H1 | happy | the help, man page and core README | read | each states the per-agent options, the trust note and the gaps |
| RF-10.E1 | edge | the man generator | `generate-man --check` | passes |
| RF-10.F1 | failure | a pack README that omits `harness-hook` | the check | fails (existing check) |
| RF-10.S | n/a — documentation | | | |

## Out of scope
- Cursor (no hooks are documented for it here).
- The git pre-commit hook as a common minimum (deferred by the owner).
- Codex rules files (`.codex/rules`): the hook refuses the same commands with a message, and rules govern the sandbox.
- OpenCode plugins, an end-of-turn gate, tool steering and OpenCode 1.x.
- Global scope and managed policy.
- A live check of Codex or OpenCode: tests use fixtures built from the docs.

## Completion criteria
- All scenarios tested/green; checker none missing.
- Manual demo with Codex (trust, `/hooks` review, a refused push, a blocked turn end) and with OpenCode 2.x (a denied `git push`), or their absence recorded.
- The standard checks pass: full suite, content ratchet, install dry runs in both scopes, `generate-man --check`.

## Questions and answers
1. Reuse `harness-hook` for Codex? → Yes, the same script (owner, 2026-12-01).
2. Codex trust and `/hooks` review? → The installer only warns (owner, 2026-12-01).
3. What for OpenCode? → Only the deny rules; the gaps are recorded (owner, 2026-12-01).
4. The git pre-commit hook? → Deferred (owner, 2026-12-01).
5. Verification without Codex installed? → Fixture tests; the live demo stays pending for the owner (owner, 2026-12-01).
6. OpenCode versions? → 2.x only; others refused (owner, 2026-12-01).
7. Which denies? → `git push`, `git merge`, `git stash` (owner, 2026-12-01).
8. Assumed by the agent and confirmed with the spec approval (owner, 2026-12-01, "Aprobada, al plan"): project scope only, a refused file blocks every agent, removal by `--uninstall-harness`, and ownership of the OpenCode rules by an exact match with the three rules, because the permissions schema has no documented field to mark them (a user's identical rule would also be removed).

## Open questions
- The name of Codex's shell tool is taken from the docs example (`Bash`); it is confirmed only by the live demo.
- OpenCode's `permissions` rule order: the docs say the last matching rule wins, so the appended denies also override a user's earlier allow for the same command; this is intended and stated in the help.

## Delivery evidence
- Base `07ccc95`; test(red) `fbe9de3` (42 tests: 33 red, 9 regression guards). AMEND-026-A `d0ae0cc` (owner-approved 2026-12-01): the 021 help fixture and the 025 RF-3.F1 agent changed because Codex now has a harness. AMEND-026-B `5acd03a` (owner-approved 2026-12-01): 2 tests for the review fixes. Hash boundary in freeze.md (the constitution declares no Test paths).
- Implementation: B1 `83c1037`, B2 `07ec1ef`, B3 none (the hook needed no change; its Codex-shaped tests pass as guards), B4 `326e601`, review fix `bb595d9`. Independent review (read-only agent): no high defect; 2 medium (a write failure on a later agent left earlier files written; a user hook that only chains our command text was replaced or removed) fixed in `bb595d9`; 2 low documented.
- Full suite `node --test tools/test/*.test.mjs`: 892 tests, 888 pass, 0 fail, 2 skipped, 2 todo. `check-branch-trace --base 07ccc95`: PASS. `check-scenarios --strict`: 40 scenarios. Content ratchet: no pack grew. `generate-man --check`: PASS. `install.sh --dry-run` in `--project` (all three agents, empty temporary project) and `--global`: wrote nothing.
- Not run: manual demo with real Codex (not installed here; trust and `/hooks` review, the name `Bash` of its shell tool, a refused push, a blocked turn end) and with OpenCode 2.4.2 (a denied `git push`).
- Known limits: the JSON files are rewritten normalized (very large integers lose precision, duplicate keys collapse; the backup keeps the original); with both `opencode.json` and `opencode.jsonc` only the `.json` is edited; OpenCode has no end-of-turn check, tool steering or `--no-verify` exception; a user rule identical to one of ours is removed with ours.
