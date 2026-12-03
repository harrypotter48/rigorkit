# Roadmap — rigorkit
Flat owner-ordered index: one HU/story/ticket per useful vertical slice, never a layer or CRUD step. Change details live in specs/changes/ (spec Origin carries HU-N); archived changes live in specs/archive/. The Change cell stores the stable change ID.

## Status values
- proposed: not selected yet.
- next: owner-selected next; at most one.
- wip: in progress; at most one.
- done: accepted change archived, keep its entry.

## Stories
| ID | Title | Why (value) | Feature | Size | Depends on | Status | Change |
|---|---|---|---|---|---|---|---|
| HU-1 | Install rigorkit with one line | A new machine gets `~/.rigorkit`, the `rigorkit` command, its help and manual page, helper scripts inside the installation and a custom area, without manual steps | updater | M | — | done | 008-updater |
| HU-2 | Learn about new versions and update the global scope | Daily check with terminal and agent notices, and `rigorkit update` for the clone and the global scope (changelog, global rules, edited copies, new packs, old script location), like `omz update` | updater | L | HU-1 | done | 010-update |
| HU-3 | Update projects and migrate 0.1.0 installs | Split on 2026-11-13 into HU-9 (registry), HU-11 (0.1.0 migration), HU-10 (project updates), HU-12 (doctor) and HU-13 (version rule); kept for history | updater | M | HU-2 | proposed | |
| HU-4 | Release tag on merge | A merge that changes `VERSION` publishes `v<VERSION>` after the toolkit tests pass, so the one-line installer gets releases without manual tagging | release | S | HU-1 | done | 009-release-tag |
| HU-5 | Close commit on archive | `sdd-archive` proposes one `type(<id>): close … [close]` commit with Outcome/Validation/Deferred/Refs, so a report reads one commit per finished change instead of every red/green/docs commit | work-tracking | S | — | done | 011-close-commit |
| HU-6 | Compact git reads for agents | `git-compact` (log/diff/status) and `git-activity --since/--until` (fetch, attribution by change-id scope, summary and close modes) in core, plus `spec-status` in sdd, so agents read activity in a few lines | work-tracking | M | HU-5 (close mode only) | done | 012-git-scripts |
| HU-7 | Deferred work file | Items the owner defers during a change go to `<git-common-dir>/rigorkit/deferred.md`, shared by worktrees and never committed, ready to move to an external backlog | work-tracking | S | — | done | 013-deferred-file |
| HU-8 | Project roadmap instead of backlog | `specs/roadmap.md` replaces `specs/backlog.md` in templates, skills and docs, with a fallback to `backlog.md` plus a notice; `backlog: external` in `.rigorkit/project.yaml` sends future slices to the deferred file | work-tracking | M | HU-7 | done | 014-roadmap |
| HU-9 | Project registry | Every `rigorkit install` into a project records its path, packs, agents, version and copy fingerprints; installs from another clone are marked development, so updates and doctor know every installation | updater | S | HU-2 | done | 015-project-registry |
| HU-10 | Update registered projects | `rigorkit update` lists outdated projects, updates only the ones the owner picks (skills, agents, `backlog.md`→`roadmap.md`), never commits or stages | updater | M | HU-9, HU-11 | done | 017-project-updates |
| HU-11 | Migrate 0.1.0 installs | Finds 0.1.0 installs in global folders and `--scan` paths, asks which tools each serves, tells edited copies by matching any 0.1.0 commit (G9: option c), and registers them | updater | M | HU-9 | done | 016-migrate-0-1-0 |
| HU-12 | rigorkit doctor | Reports versions, edited copies, shadowing custom items, missing locations and stale pair lines; repairs only official script permissions | updater | S | HU-9 | done | 018-doctor |
| HU-13 | One version rule | The remote installer and the global record reject leading zeros like the update does | release | S | — | done | 019-version-rule |
| HU-14 | One question for a scan | `rigorkit scan` finds every project first, shows them with their suggested tools and asks once (all, each or none), skips work for tools not chosen and shows progress, so a first scan of many projects is quick and never looks stuck | updater | S | HU-11 | done | 020-scan-batch |
| HU-15 | Terminal colors across the CLI | Semantic terminal colors make questions, diffs and outcomes readable while preserving plain captures and script-owned output | cli | S | — | done | 021-terminal-colors |
| HU-16 | Global rules from the one-line install | The one-line installer offers to install only the global rules for the tools it detects, and `rigorkit install` gets a rules-only option, so everything global is in place without copying skills globally | installer | S | HU-1 | done | 022-global-rules-on-install |
| HU-17 | Atomic rules write that keeps your original | A global rules install never leaves an instruction file half written and never replaces the first backup of the user's original, so a failed or repeated install cannot lose their instructions | installer | S | HU-16 | proposed | 023-atomic-rules-write |
| HU-18 | Reviewers delegate mechanical checks to DevBooster | `architecture-reviewer`, `frontend-reviewer` and the `architecture-boundaries` and `frontend-structure` skills run `devbooster check` when it is available and review only what a rule cannot see (misplaced business logic, concrete implementations in use cases); without `.devbooster/` they say so in one line | architecture | M | DevBooster `check` (HU-1 to HU-6), `lib/devbooster.sh` | done | 024-reviewers-devbooster |
| HU-19 | Hard harness in Claude Code | The installer writes a project hook that runs `devbooster check` when the turn ends and makes the agent fix every `blocker` (with a retry limit); warnings are only reported | harness | M | HU-18 | done | 025-claude-code-harness |
| HU-20 | Harness in Codex and OpenCode | A short investigation of what each tool supports, then only the supported part is implemented, with the git pre-commit hook as the common minimum | harness | M | HU-19 | done | 026-codex-opencode-harness |
| HU-21 | DevBooster installs the latest compatible release | `rigorkit install --with-devbooster` and `rigorkit update` take the newest `v1.x.y` of the public DevBooster (at least 1.1.0) after a compatibility check, refuse a moved tag, announce a new major in `update` and `doctor`, and install an exact version with `--devbooster-version` | harness | M | HU-18, DevBooster `check` released | done | 027-devbooster-latest |

## Open questions
- HU-2/HU-3 reuse the owner answers and clarification findings recorded in `specs/archive/008-updater/full-draft.md` and `clarification.md` (rounds 1–2, 2026-11-11). Pending owner choices: HU-3 — G9 (HU-2's choices were answered or delegated in `specs/archive/010-update/spec.md` answers 3–5). HU-3 follow-ups from 010: remove `pair` lines when a pack is no longer installed (architecture review L11); align `tools/install-remote.sh`'s newest-tag rule with the update's (no leading zeros, 010 K15). G9 (owner, 2026-11-13): an installed copy counts as unedited if it matches the content at any commit whose VERSION was 0.1.0 (option c).
- work-tracking (owner, 2026-11-12): proposed change IDs follow the work order — HU-5→011, HU-6→012, HU-7→013, HU-8→014; triage confirms. HU-3 also renames `specs/backlog.md` → `specs/roadmap.md` in installed projects; until then HU-8's fallback covers them.
