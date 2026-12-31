# Changelog

## 0.14.0
Global rules: unchanged
New packs: none

- The frozen-test, branch-trace and scenario checks now run in DevBooster: the SDD skills and CI ask them with `rigorkit script verify <tests|trace|scenarios>`, and rigorkit ships no checker copies. They need DevBooster 2.1.0 or later; without it the check is reported as not run, never as passed.
- `rigorkit clean-checkers [--dry-run] [<folder>]` removes unchanged old copies from `specs/scripts/` after asking. `rigorkit update` names edited skill folders that still keep them.
- `--with-devbooster` installs DevBooster 2.1.0 or later (major 2). A recorded major 1 moves up on its own, and versions below 2.1.0 are refused, also with `--devbooster-version`: a project pinned to one must raise its `version`.
- A spec whose status negates approval no longer counts as approved.
- `test-summary` keeps the failing test names with expected, received and location.
- Frozen tests: a later `test(red)` may only add lines, a pinned red accepts no change, and a cited amendment must be written under `specs/`.
- `git push`, `merge` and `stash` stay refused when wrapped in a `rigorkit script`.

## 0.13.0
Global rules: changed
New packs: none

- `harness-hook pretool` also refuses suffixed package scripts (`test:*`, `build:*`, `lint:*`, `typecheck:*`), `next build`, `playwright test`, `tsx --test` and recursive `pnpm` runs.
- With the Claude Code or Codex harness the agent runs test, build, lint and typecheck through `devbooster run <task>` without asking; without it, it gives you the commands and reports them pending.
- `rules-check` without a base lists at most 50 findings (blockers first) and counts the rest by rule; engine error lines are cut at 300 characters.
- `code-context` says when `rg` is missing.
- `harness-hook stop` blocks a final answer that asks you to run a test or build command in a shell block.

## 0.12.3
Global rules: unchanged
New packs: none

- Global rules are written to a temporary file and renamed over the instruction file, so an interrupted write never leaves it empty or partial.
- `<file>.rigorkit.bak` is never replaced; later changes save the previous content in `<file>.rigorkit.bak.last`.
- A run that fails midway records the rules it wrote and the packs it finished, and `rigorkit update` rewrites rules only in the agent's own instruction file.

## 0.12.2
Global rules: unchanged
New packs: none

- `rules-check` treats a `.devbooster/config.yaml` that declares only `run:` tasks (no top-level `rules:`) as holding no mechanical rules, so a project that adopts `devbooster run` without rules no longer gets a rule-engine error.

## 0.12.1
Global rules: unchanged
New packs: none

- `harness-hook` finds the DevBooster that Rigorkit installed (`~/.dev-productivity-suite/bin`) before PATH when redirecting to `devbooster run`.
- `rigorkit doctor` notes, per project, when DevBooster supports `run` but `.devbooster/config.yaml` declares no tasks (propose them with `core-init`) or the Claude Code/Codex harness hooks are missing (with the `install --harness` command). Notes never change the exit status or write files.
- `core-init` proposes the `.devbooster/config.yaml` run tasks from the project's declared scripts.

## 0.12.0
Global rules: unchanged
New packs: none

- `harness-hook pretool` now points raw test, build, lint and typecheck commands to `devbooster run <task>` when the project declares the task in `.devbooster/config.yaml` and DevBooster supports `run`; otherwise it keeps the `test-summary`/`first-error` guidance.
- SDD: a valid `test(red)` (assertion failure via `devbooster run test`) is committed without owner approval, `test(amend)` needs a cited reason instead of prior approval, and plan and tasks no longer wait for owner approval. Hash and integrity checks, reviewers, the spec gate and slice acceptance are unchanged.

## 0.11.0
Global rules: unchanged
New packs: game, godot

- New lane `game`: reuses the software stations for Understand, Design and Learn and adds a Build station for bounded iteration passes and a Verify station for playtest evidence. `rigorkit install --lane game` installs it; `rigorkit lane set game` declares it.
- New pack `game` (engine neutral) with the sh helpers `iteration-log.sh` and `playtest-status.sh`, and new pack `godot` with GDScript guidance, a compile check and test runner (GDScript) and the sh script `run_smoke.sh`. `--pack all` now also installs both packs. A human playtest counts only from the owner's own message; missing evidence is pending, never green.
- Adapted in part from awesome-gamedev-agent-skills (Apache-2.0); see each pack's NOTICE.md.

## 0.10.0
Global rules: unchanged
New packs: none

- A lane is now a package: `lanes/<name>/lane.yaml` lists the packs of the lane and maps the five departments to their stations. `rigorkit install --lane software` installs by lane, validates the definition before writing anything (also with `--dry-run`) and records the lane; `--list` shows lanes first. Your own lanes in the custom folder replace the official one of the same name.
- `rigorkit doctor` flags a project with no declared lane and prints the command to fix it. `rigorkit lane set <lane> --project <dir>` declares the lane with a diff and a confirmation. A lane with a problem stops with nothing written and a clear error.
- Everything the installer, `doctor` and the help print now speaks of factory, lanes, departments and stations instead of skills.

## 0.9.1
Global rules: changed
New packs: none

- The five departments (Understand, Design, Build, Verify, Learn) are now the visible flow: every update opens with `Department · actions` and closes with `result → next dept/approval`, and work is never labelled by spec ID, stage number or skill name. The SDD README maps each department to its stations in a software lane table, `sdd-resume` reports the department first, and the project template carries the same rule. A toolkit test fails when an SDD skill or agent does not declare its department.

## 0.9.0
Global rules: unchanged
New packs: none

- `architecture-reviewer`, `frontend-reviewer` and the `architecture-boundaries` and `frontend-structure` skills run `devbooster check` when it is available and review only what a rule cannot see. The new `rules-check` script of the core pack reports the mechanical result.
- Opt-in hard harness for Claude Code: the installer writes project hooks that block forbidden tools and, when the turn ends, make the agent fix every DevBooster `blocker` with a retry limit. Warnings are only reported.
- Harness for Codex and OpenCode: only what each tool supports is installed, with the git pre-commit hook as the common minimum.
- `rigorkit install --with-devbooster` and `rigorkit update` install the newest compatible `v1.x.y` of the public DevBooster (at least 1.1.0) after a compatibility check, refuse a tag that moved, and announce a newer major in `update` and `doctor`. `--devbooster-version X.Y.Z` installs an exact version. The previous release stays until its replacement is verified.

## 0.8.3
Global rules: unchanged
New packs: none

- Rigorkit can optionally install and update DevBooster at a pinned release. `code-context` and `git-compact` delegate to a compatible DevBooster and retain their bundled fallbacks.

## 0.8.2
Global rules: unchanged
New packs: none

- `git-compact diff` preserves the Git index timestamp in its private copy so rapid, same-size edits still appear in the diff.

## 0.8.1
Global rules: changed
New packs: none

- Factory updates announce department actions on entry, including first-use notices, and results and the next gate on exit. Projects without local configuration use the default software departments.

## 0.8.0
Global rules: unchanged
New packs: none

- The Factory's software lane can deliver an approved normal, single-repo story with only `spec.md` and `tasks.md`, one functional block and one combined diff review in Verify. Design and validation evidence live in `tasks.md`. Larger and critical changes keep their existing workflow.
- `spec-status` recognizes validation recorded in `tasks.md` for these stories. Existing `validation.md` records still work.
- `rigorkit script code-context find <symbol> [path]` groups textual references by file with `rg`. `sdd-context`, `sdd-explorer` and `sdd-legacy-review` use it to find reference candidates.

## 0.7.0
Global rules: unchanged
New packs: none

- The one-line installer offers, once and on a terminal, to install only the global rules of `core` (no skills or agents) for the tools it finds, with a backup next to each existing file. Say no, set `RIGORKIT_NO_RULES`, pipe the installer or redirect its output to skip it; it then prints the command to run later. It also writes `~/.rigorkit-version` and the global record, as any global install does. Nothing from the clone runs without your yes.
- `rigorkit install --pack core --agent claude --global --rules-only` installs only the rules of a pack; `rigorkit update` keeps them current like any global rules and copies no skills for them.
- A global rules install refuses a destination that is a broken link, a folder or another non-regular file before writing anything.

## 0.6.2
Global rules: unchanged
New packs: none

- Rigorkit-owned CLI output now uses semantic colors only for terminal destinations, independently for stdout and stderr: additions/successes green, removals/errors red, questions/warnings yellow and headings cyan. Ordinary paths and typed answers keep the terminal default.
- Non-empty `NO_COLOR` or `TERM=dumb` disables styling; agents using a pseudoterminal can set `NO_COLOR=1`. Pipes, files, installed content and agent notices stay plain, and `rigorkit script` preserves each script's own output and colors.

## 0.6.1
Global rules: unchanged
New packs: none

- `rigorkit scan` lists every project it finds first and asks one question: `y` registers all with the suggested tools, `e` asks per project, `n` none. It shows progress and skips copies of tools you did not choose, so a first scan is quicker and never looks stuck waiting for an answer.
- README: quick start for new and existing installs, and the factory diagram.

## 0.6.0
Global rules: unchanged
New packs: none

- `rigorkit scan [--save] [<folder>...]`: finds the projects where rigorkit is installed (folders with `.rigorkit-version` below `scan_paths` in `~/.config/rigorkit/config`, skipping `scan_exclude`), asks which tools each serves, marks copies you edited since 0.1.0 and registers them.
- `rigorkit update` now also updates registered projects: one question per outdated project, edited copies asked overwrite or keep with the diff, development installs asked apart, records of deleted folders removable, and the `specs/backlog.md` → `specs/roadmap.md` rename offered. Nothing is committed or staged.
- `rigorkit install --project` registers each project in `~/.local/state/rigorkit/projects`.
- `rigorkit doctor`: read-only report of versions, edited or missing copies, shadowing custom items and outdated or missing projects; it only repairs the execute bit of official scripts.
- The one-line installer and the records reject versions with leading zeros, like `rigorkit update`.
- After updating: run `rigorkit scan --save ~/workspace` (or your folders) once, then `rigorkit update` to bring your projects up to date.

## 0.5.0
Global rules: unchanged
New packs: none

- `rigorkit script deferred add|list|clear`: work you defer during a change goes to `.git/rigorkit/deferred.md`, shared by worktrees and never committed; project rules tell agents to use it and `sdd-archive` lists what the change deferred.
- `specs/backlog.md` is now `specs/roadmap.md`, with statuses `proposed|next|wip|done`. Existing projects keep working: `sdd-slice` reads `backlog.md` and tells you once to run `git mv specs/backlog.md specs/roadmap.md`.
- `backlog: external` in `.rigorkit/project.yaml`: proposed slices go to the deferred file and the roadmap keeps only selected and finished work.

## 0.4.0
Global rules: changed
New packs: none

- Commit convention in project rules: `type(<id>): summary` with the change ID, no scope without a change, `Refs:` footer only with a ticket or HU; `test(red|green|amend)` put the ID first.
- `sdd-archive` proposes one `[close]` commit per change with Outcome, Validation, Deferred and Follow-ups.
- New helper scripts (`rigorkit script <name>`): `git-compact` (short log/diff/status), `git-activity` (work per change ID across repositories) and `spec-status` (state of every SDD change); the global rules now name them.

## 0.3.0
Global rules: unchanged
New packs: none

- `rigorkit update`: moves `~/.rigorkit` to the newest release, shows this changelog and refreshes your global scope, asking before it rewrites startup blocks, global rules, edited copies, new packs or old scripts.
- Daily update check at shell start and in `rigorkit` runs (`update_mode`: prompt, reminder, disabled; `update_days`).
- Entry skills tell you once per session when a new version exists.
- `rigorkit install --global` records what it installed in `~/.local/state/rigorkit/global`.
- From 0.2.0: move the clone by hand once (README, "Update from 0.2.0").

## 0.2.0
Global rules: changed
New packs: none

- One-line installer into `~/.rigorkit`, the `rigorkit` command, its manual page and the custom area.
- Global rules call helper scripts with `rigorkit script <name>`.
- Release tags are published by CI on merge.

## 0.1.0
Global rules: changed
New packs: core, sdd, architecture, frontend, design, security

- First release: packs installed with `install.sh`.
