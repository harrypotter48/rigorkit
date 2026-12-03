# Spec 025 — Hard harness for Claude Code
> Status: approved · Tier: story (size L, owner decision to keep one story) · DoD: normal · Owner repo: rigorkit · Affected repos: rigorkit
> Origin: HU-19 — a project can opt in to hooks that make Claude Code run the project's mechanical rules, use the filtered tools and respect the owner's git rules without relying on the agent remembering them.

## Context and goal
Rules written in instructions depend on the agent remembering them. The mechanical rule check (change 024) already exists, but nothing makes an agent run it, nothing stops it from pushing or stashing, and nothing steers it to the filtered tools that save tokens. Claude Code can enforce these with a hook when a turn ends, a hook before each tool call and permission rules; this change uses the hooks. The goal is an opt-in installation that writes them into the project's Claude Code settings, safely and removably, so any agent session in that project is held to the same gate.

## Users / actors
- The owner of a project who opts in.
- A teammate who opens the project in Claude Code (terminal, IDE or desktop app) and meets the committed hooks.
- The agent working in the project.
- The installer (`rigorkit install`), which has never written Claude Code settings before.

## User stories
- H1: As an owner I want to opt in with one explicit option so rigorkit never edits my settings unasked.
- H2: As an owner I want the agent unable to finish a turn while the project's blockers stand, with a bounded number of retries, so mechanical rules hold without trapping the agent.
- H3: As an owner I want push, merge, stash and unapproved `--no-verify` refused, so my git rules are enforced and not only written.
- H4: As an owner I want raw test, build, git-read and search commands refused with the filtered tool to use instead, so output stays small.
- H5: As an owner I want each turn to end with the state of the active changes, and to be stopped when tasks are marked done in a change whose spec is not approved.
- H6: As an owner I want to remove everything the option added, leaving my own settings intact.

## Acceptance
In a project installed with the option, an agent that ends a turn with a blocker is sent back to fix it up to three times and then released with an explicit notice; `git push`, `git merge`, `git stash` and a `--no-verify` outside a `test(red)` commit are refused; a raw test, build, git-read or search command is refused with the tool to use; the end of each turn shows the active changes' state. Without the option nothing changes, and a removal option takes out only what rigorkit added.

## Invariants
- INV-1: Without the explicit option, the installer never creates or changes Claude Code settings.
- INV-2: Every write to the settings keeps all keys and entries the user already had and keeps a backup of the original; a file that cannot be parsed is never overwritten.
- INV-3: The hooks never modify project files and never use the network.
- INV-4: The hooks never build commands from file contents or from the agent's text; the commands they run are fixed.
- INV-5: A hook that cannot do its job (rigorkit or the engine missing, an internal error) lets the agent continue and says so in one line; it never blocks for its own failure.
- INV-6: Everything the option adds is recognizable as rigorkit's, so it can be updated or removed without touching the rest.
- INV-7: No hook output contains raw control characters from project content.

## Functional requirements (EARS)
### Installation (H1, H6)
- RF-1: WHEN `rigorkit install --harness` runs for a project with the Claude Code agent, THE SYSTEM SHALL add rigorkit's hooks to the project's Claude Code settings, creating the file when it does not exist and keeping a backup of an existing one.
- RF-2: WHEN the option runs again, THE SYSTEM SHALL leave the settings unchanged if rigorkit's entries are current, and replace only its own entries if they are outdated.
- RF-3: IF the settings file is not valid, the scope is global, or the Claude Code agent is not selected, THEN THE SYSTEM SHALL refuse with an error naming the reason and write nothing.
- RF-4: WHEN `--dry-run` is given, THE SYSTEM SHALL show what would be added or replaced and write nothing.
- RF-5: WHEN `rigorkit install --uninstall-harness` runs, THE SYSTEM SHALL remove only rigorkit's entries and keep every other key and entry.
- RF-6: WHEN an install runs without `--harness`, THE SYSTEM SHALL leave the Claude Code settings untouched.
### Gate when the turn ends (H2, H5)
- RF-7: WHEN the agent ends a turn and the mechanical rule check finds at least one blocker, THE SYSTEM SHALL keep the agent working and give it the findings as the reason.
- RF-8: WHEN the agent has been kept working three times in one session because of blockers and some remain, THE SYSTEM SHALL let it finish and show an explicit notice that blockers remain.
- RF-9: IF the check cannot run or finds only warnings, THEN THE SYSTEM SHALL not keep the agent working and shall show one line with the reason or the warnings.
- RF-10: THE SYSTEM SHALL run the full check with no base, so every blocker of the project counts.
- RF-11: WHEN a turn ends in a project with active changes, THE SYSTEM SHALL show one line per change with its state.
- RF-12: IF a change has tasks marked as done while its spec is not approved, THEN THE SYSTEM SHALL keep the agent working with that reason, counted in the same three retries.
### Permissions and tool steering (H3, H4)
- RF-13: THE SYSTEM SHALL refuse `git push`, `git merge` and `git stash` with any arguments.
- RF-14: WHEN a commit uses `--no-verify`, THE SYSTEM SHALL refuse it unless its message starts with `test(red)`.
- RF-15: WHEN the agent runs a test runner directly, THE SYSTEM SHALL refuse it and name the filtered test tool to use.
- RF-16: WHEN the agent runs a build, lint or type-check command directly, THE SYSTEM SHALL refuse it and name the first-error tool to use.
- RF-17: WHEN the agent runs a raw git read (log, diff or status) or a recursive text search for a symbol, THE SYSTEM SHALL refuse it and name the compact git tool or the code-context tool to use.
- RF-18: WHERE a command is already run through a rigorkit tool, THE SYSTEM SHALL let it run.

## Non-functional requirements
- NFR-1: The end-of-turn hook adds at most 10 seconds over the engine's own run time on a project of 5,000 files [proposed; measured].
- NFR-2: The before-tool hook adds at most 200 milliseconds to a command [proposed; measured].

## Test scenarios
### RF-1
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | a project with an existing settings file | install with the option | rigorkit's entries are added, the other keys are intact, a backup exists |
| RF-1.E1 | edge | no settings file | install with the option | the file is created with only rigorkit's entries |
| RF-1.F1 | failure | the settings directory cannot be written | install with the option | an error naming the path, nothing half written |
| RF-1.S1 | security | the settings contain the user's own deny and allow rules | install with the option | none of them is removed or reordered |
### RF-2
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-2.H1 | happy | entries already current | run again | the file is byte-identical |
| RF-2.E1 | edge | entries from an older version | run again | only rigorkit's entries are replaced |
| RF-2.F1 | failure | the user edited one of rigorkit's entries | run again | the edited entry is replaced and reported, never duplicated |
| RF-2.S | n/a — same boundary as RF-1.S1 | | | |
### RF-3
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-3.H1 | happy | settings that are not valid JSON | install with the option | refused with the reason, file untouched |
| RF-3.E1 | edge | global scope requested | install with the option | refused, nothing written |
| RF-3.F1 | failure | the Claude Code agent is not selected | install with the option | refused, nothing written |
| RF-3.S1 | security | the settings path is a link that leaves the project | install with the option | refused, nothing written |
### RF-4
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-4.H1 | happy | a project without the entries | install with the option and dry run | the additions are shown, nothing written |
| RF-4.E1 | edge | entries current | dry run | it says there is nothing to change |
| RF-4.F1 | failure | invalid settings | dry run | the refusal is shown, nothing written |
| RF-4.S | n/a — a dry run writes nothing by RF-4 itself | | | |
### RF-5
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-5.H1 | happy | entries installed next to user entries | uninstall | only rigorkit's are gone |
| RF-5.E1 | edge | the file held only rigorkit's entries | uninstall | the file is left without them and valid |
| RF-5.F1 | failure | no entries present | uninstall | it says there is nothing to remove and changes nothing |
| RF-5.S1 | security | the user's hooks have the same command text in another event | uninstall | they are kept |
### RF-6
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-6.H1 | happy | a project with settings | install without the option | settings byte-identical |
| RF-6.E1 | edge | a project without settings | install without the option | no settings file is created |
| RF-6.F1 | failure | invalid settings | install without the option | the install does not read or touch them |
| RF-6.S | n/a — covered by INV-1 | | | |
### RF-7
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-7.H1 | happy | the check finds one blocker | the turn ends | the agent keeps working with the findings as the reason |
| RF-7.E1 | edge | blockers in many files | the turn ends | all findings are in the reason, in the compact format |
| RF-7.F1 | failure | the reason text has control characters | the turn ends | it is shown escaped |
| RF-7.S | n/a — covered by INV-7 | | | |
### RF-8
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-8.H1 | happy | blockers remain after three retries | the fourth turn end | the agent finishes with an explicit notice |
| RF-8.E1 | edge | the blockers are fixed on the second retry | the turn ends | the agent finishes with no notice and the count resets |
| RF-8.F1 | failure | the retry counter cannot be read or written | the turn ends | the agent finishes with a one-line notice, never blocked |
| RF-8.S | n/a — the counter holds no project data | | | |
### RF-9
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-9.H1 | happy | no engine or no rules | the turn ends | the agent finishes and one line gives the reason |
| RF-9.E1 | edge | only warnings | the turn ends | the agent finishes and the warnings are shown |
| RF-9.F1 | failure | the engine ends with an error | the turn ends | the agent finishes and the error line is shown |
| RF-9.S | n/a — covered by INV-5 | | | |
### RF-10
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-10.H1 | happy | an old blocker in a file the agent did not touch | the turn ends | it keeps the agent working |
| RF-10.E1 | edge | the old blocker is downgraded in the project's rules | the turn ends | it does not keep the agent working |
| RF-10.F1 | failure | the project is not a Git repository | the turn ends | the agent finishes with the one-line reason |
| RF-10.S | n/a — no new boundary | | | |
### RF-11
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-11.H1 | happy | one change in progress | the turn ends | one line with its identifier and state |
| RF-11.E1 | edge | no active change | the turn ends | no line |
| RF-11.F1 | failure | the project has no specs folder | the turn ends | no line and no error |
| RF-11.S1 | security | a change name with control characters | the turn ends | it is shown escaped |
### RF-12
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-12.H1 | happy | a task marked done and a draft spec | the turn ends | the agent keeps working with the reason |
| RF-12.E1 | edge | the same condition after three retries | the turn ends | the agent finishes with the notice |
| RF-12.F1 | failure | the spec has no status line | the turn ends | not treated as approved, one-line reason |
| RF-12.S | n/a — covered by INV-3 | | | |
### RF-13
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-13.H1 | happy | the agent runs `git push` | the call | refused |
| RF-13.E1 | edge | `git merge` and `git stash pop` with arguments | the call | refused |
| RF-13.F1 | failure | `git commit` or `git add` | the call | allowed |
| RF-13.S1 | security | the command hides the word behind a chained command or a subshell | the call | the refused subcommand is still refused |
### RF-14
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-14.H1 | happy | a commit with `--no-verify` and a message starting `test(red)` | the call | allowed |
| RF-14.E1 | edge | a commit with `--no-verify` and any other message | the call | refused |
| RF-14.F1 | failure | `--no-verify` with a message the hook cannot read | the call | refused |
| RF-14.S1 | security | a message that starts with `test(red)` inside a longer chained command | the call | judged on the commit's own message only |
### RF-15
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-15.H1 | happy | `yarn test` | the call | refused, naming the test tool |
| RF-15.E1 | edge | `npx jest`, `pytest`, `node --test` and `npm test` | the call | each refused |
| RF-15.F1 | failure | a command that only contains the word test in an argument | the call | allowed |
| RF-15.S | n/a — steering only, no new input | | | |
### RF-16
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-16.H1 | happy | `tsc` or `yarn build` | the call | refused, naming the first-error tool |
| RF-16.E1 | edge | `eslint` and `yarn lint` | the call | each refused |
| RF-16.F1 | failure | a command that only mentions build in a path | the call | allowed |
| RF-16.S | n/a — steering only, no new input | | | |
### RF-17
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-17.H1 | happy | `git diff` | the call | refused, naming the compact git tool |
| RF-17.E1 | edge | `grep -r` and `rg` for a symbol | the call | refused, naming the code-context tool |
| RF-17.F1 | failure | `git commit` and `git add` | the call | allowed |
| RF-17.S | n/a — steering only, no new input | | | |
### RF-18
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-18.H1 | happy | the command goes through the filtered test tool | the call | allowed |
| RF-18.E1 | edge | the filtered tool wraps a raw test command | the call | the outer command is judged, the inner one is not |
| RF-18.F1 | failure | the filtered tool is missing | the call | the refusal says so in one line |
| RF-18.S | n/a — covered by INV-4 | | | |

## Out of scope
- Codex and OpenCode (HU-20).
- Global scope and managed policy settings.
- Changing a project's mechanical rules or the engine.
- Permission rules (`permissions.deny`): every refusal is made by a hook, because one refusal depends on the commit message and a single mechanism keeps removal exact.
- Making any hook mandatory: Claude Code decides whether committed hooks run (workspace trust).
- A per-project choice of the retry count or of the denied commands (a later story).

## Completion criteria
- All scenarios tested/green; checker none missing.
- Manual demo in a throwaway project with Claude Code: install with the option, an agent ending a turn with a blocker, a refused push and a refused raw test, then uninstall.
- The standard checks pass: full suite, content ratchet and install dry runs in both scopes.

## Questions and answers
1. How does a project receive the hook? → Opt-in with an explicit install option (owner, 2026-12-01).
2. How many retries? → Three, then release with an explicit notice (owner, 2026-12-01).
3. What if the check cannot run or only warns? → Do not block; one line (owner, 2026-12-01).
4. Any blocker or only introduced ones? → Any blocker, full check (owner, 2026-12-01).
5. Scope? → The complete hard harness: gate, deny rules, before-tool steering and the status line (owner, 2026-12-01).
6. How to organize? → One large story with blocks, one acceptance (owner, 2026-12-01).
7. Which commands are denied? → `git push`, `git merge`, `git stash`, and `--no-verify` except for the `test(red)` commit (owner, 2026-12-01).
8. Which tools are steered? → Tests to the filtered test tool, build/lint/type-check to first-error, git reads to the compact git tool, searches to code-context (owner, 2026-12-01).
9. What does the status check do? → Shows the state and blocks only when tasks are marked done in a change whose spec is not approved (owner, 2026-12-01).
10. Assumed by the agent from the recommendation and confirmed with the spec approval (owner, 2026-12-01): global scope refused, an invalid settings file refused, removal by a separate option, and the three retries counted per session.

11. Refusals by hook instead of `permissions.deny`, so RF-1 says hooks only: amendment approved with the plan (owner, 2026-12-01, "Aprobado, a construir").

## Open questions
- None.
- The risk of one large story is recorded here: a failing block holds the whole acceptance; blocks are built and verified one at a time to limit it.

## Delivery evidence
- Base `07ccc95` (close of 024); test(red) `18071fc` (70 tests). AMEND-025-A `2870f42` (owner-approved 2026-12-01): the 021 fixture lists the new `help install` lines and 17 tests were added in `025-harness-review.test.mjs`; no original assertion changed. Hash boundary in freeze.md (the constitution declares no Test paths).
- Implementation: B1 `277f8db`, B2 `584a174`, B3 and B4 `cb6f714`, B5 `c12acde`. Independent review (read-only agent): 3 high, 6 medium and several low findings, each verified with a probe and fixed in `de74fdc`.
- Full suite `node --test tools/test/*.test.mjs`: 848 tests, 844 pass, 0 fail, 2 skipped. `check-branch-trace --base 07ccc95`: PASS. `check-scenarios --strict`: 72 scenarios. Content ratchet: no pack grew. `generate-man --check`: PASS. `install.sh --dry-run` in `--project` and `--global`: wrote nothing.
- Not run: manual demo with real Claude Code (the `systemMessage` display on Stop and the workspace trust prompt are unverified).
- Known limits: refusals steer, they are not a security boundary (aliases, `echo "git push" | sh`, `ssh host git push` escape); `.bak` is kept only for the first write; settings with BOM, comments or empty content are refused; `npm run test:unit` is not refused. Owner decision open: RF-12.F1 (a spec with no status line blocks vs only informs).
