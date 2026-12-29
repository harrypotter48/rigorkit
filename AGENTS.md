# AGENTS.md — rigorkit

## Project
Tool-neutral skills and agents for Claude Code, Codex, Cursor and OpenCode, grouped in `packs/<topic>/`. Markdown plus a Bash installer (`install.sh`), a POSIX sh CLI (`bin/rigorkit`) and a one-line installer (`tools/install-remote.sh`); the toolkit needs no build. The isolated Astro/Starlight website lives in `site/` and has its own npm build/test commands.

## Factory departments, lanes and packs
- Rigorkit organizes verified work through Understand, Design, Build, Verify and Learn. Departments are responsibilities, not a rigid waterfall: test preparation can precede code and findings can return to earlier work.
- A lane adapts departments to a work type; software, game and growth are the implemented lanes. Prompts and executable plugin/workflow engines remain deferred.
- A pack distributes named capabilities. sdd provides software activities; game (lane stations) and godot (engine specialists) serve the game lane; design/security/architecture/frontend remain specialists with unchanged triggers and member names. growth supplies the five commercial stations; core adds optional project initialization/context alongside unchanged global-only rules/scripts.
- .rigorkit/project.yaml is a project-owned declarative agreement, not execution/approval state. Invoke core-context when available; absent read approved project refs and report routing gaps; no config means default software departments. Configuration never grants authority or weakens mandatory reviewers/checks/gates.
- core-init interviews/proposes before approved writes; configuration-only never calls sdd-init. Direct sdd-init/adopt stay usable without core; no auto-migration/installation or project rewriting.
- The pack stays the namespace of its members: `<pack>-<role>`. `--pack` and the pack folders keep their names.
- User-facing Factory updates open `Department · actions` (Understand, Design, Build, Verify, Learn; the lane sets what each does) and close `result → next department/approval`. Label work by department, never by spec/change ID, stage number or skill name; an ID is only a reference. Give any first-use skill notice as a department action in the entry update. Use defaults without project YAML; share skill names only when asked.
- The factory coordinates stations; SDD remains the method per slice: slice → spec/clarify → design/plan/tasks → tests → build → review/owner acceptance → close/learnings. A HU/ticket describes a useful vertical slice; tasks stay internal. Implement only agreed behavior/constraints, no speculative branches or guessed defaults.
- Every new technical decision needs owner approval before application. Reused repo/vault decisions must be communicated with their source and applicability; conflicts/uncertainty return to the owner. Accept each slice separately; never infer authority for another slice, commit, push or merge.
- Consult the configured vault/repo learnings selectively whenever needed at any station; reuse valid context, repo wins. Repo-specific facts stay in the repo, reusable team lessons in specs/learnings/, cross-project vault promotion only with approval.
- With the rigorkit Claude/Codex hooks the agent runs declared test/build/lint/typecheck via `devbooster run <task>` without asking; without them it gives the owner those commands and `rigorkit install --harness`, and reports them pending. Browser/Docker/e2e/installation/migrations/seeds/deploy need an explicit request. Missing infrastructure means pending evidence. Stricter project/user gates win.
- Valid test(red) (assertion failure via `devbooster run test`) commits without owner approval; pin hash/base/test paths; builder never edits frozen tests. Amendments need a cited test(amend); applicable integrity/trace checks precede reviewers. Missing or stale evidence is pending, not green; owner alone accepts each slice.
- Public documentation describes the factory, its lanes and every member with its current name; a change that adds, renames or removes a member corrects the affected README in the same change.
- `VERSION` at the repository root is the only copy of the version (semantic versioning, bumped by hand in a pull request; after the merge `.github/workflows/release-tag.yml` publishes `v<VERSION>` once the toolkit tests pass; never tag by hand). `install.sh --version` prints it, `--list` shows the local and installed versions, and the installer records the installed version in `.rigorkit-version` at the scope root.

## Layout
```
packs/<topic>/
  README.md             contents and usage
  skills/<name>/        SKILL.md and local templates/checklists/references
  agents/<name>.md      neutral agents converted by install.sh
  rules.md              optional global rules, --global only, between markers
  scripts/<name>        optional rule helpers, run from the clone with `rigorkit script <name>`
install.sh
bin/rigorkit           CLI entry point (POSIX sh); bin/ holds only this file
help/<command>.txt     single help source; man/man1/rigorkit.1 is generated by tools/generate-man.mjs
custom/                user packs and scripts in ~/.rigorkit (git-ignored); never written by rigorkit
VERSION                  single source of the toolkit version (semver)
site/                  website only; dependencies/generated files never installed as packs
.github/workflows/     website checks, gated Pages publication and release tagging
```

## Skills
- Agent Skills format: `skills/<name>/SKILL.md`, frontmatter `name` and `description`.
- `name`: lowercase letters/numbers/hyphens, at most 64 characters, matching its folder. The name starts with its pack name (`core-`, `sdd-`, `architecture-`, `frontend-`, `design-`, `security-`); agents and skills follow the same rule.
- `description`: English, at most 300 characters; purpose, when to use it, and one or two request phrases. Always single-quoted; escape apostrophes as `''`. An unquoted `: ` breaks strict YAML parsers such as OpenCode's.
- Every skill declares its top 1% role. SDD pairs spec→clarify and plan→tasks without intermediate approval; each pair ends at its user gate. Other skills stop at their declared gate; stricter project/user gates win. Reference skills instead declare `**Type: reference.**`; they have no role/stop of their own and follow the caller.
- Self-contained: files used by a skill live in its folder; never read another skill's files.
- Between packs, invoke skills/agents by name, never path. If absent, say so in one line and continue; no pack requires another to function.
- Content is English, except Spanish structure aliases and quoted examples. Identifiers and filenames are English.

## Neutral agents
```markdown
---
name: <name>
description: '<purpose and activation>'
readonly: true            # optional: installer removes write permissions
tier: cheap | strong      # optional, never a concrete model
---
<instructions>
```
- Users map tiers per tool in `~/.config/rigorkit/models`; without a mapping, inherit the session model. Explorers use cheap, reviewers strong. Spanish aliases `barato`/`fuerte` remain supported; English keys take precedence.
- Every agent declares its top 1% role in its body. Reviewers are readonly and cannot run git; callers provide the diff. Builders write and omit `readonly`. Review mode distinguishes introduced/pre-existing findings with severity/verdict; audit mode lists folder debt by rule.
- One line per frontmatter field. Extend `install.sh` for missing neutral-format capabilities; never handwrite tool-specific variants.

## General rules
- Follow the SDD pack's process under `specs/`; `specs/constitution.md` governs.
- Generic content only: no work-project code, internal names, business data or secrets.
- Reference third-party skills from the pack README; do not copy them.
- Add procedures agents must execute or practices reused across projects.
- The content check reports a member whose name does not start with its pack name, and an agent whose body omits its top 1% role.
- **Content ratchet**: `node tools/measure-content.mjs --root . --baseline specs/baselines/content-ratchet.txt` compares the current content with the ratchet baseline (0% growth over every pack it contains, and a new pack needs a new baseline). Growth is a decision, not an accident: capture a new baseline with `node tools/capture-baseline.mjs --source <commit> --output <file> --target 0` after the owner approves it. Historical baselines remain unchanged, including 006.
- Changes to `install.sh` or `bin/rigorkit` require `--dry-run` in both `--project` and `--global` modes.
- Never replace user instructions: `install.sh` writes only between `<!-- rigorkit:<pack>:start/end -->` markers and keeps `<file>.rigorkit.bak`.
- Each `rules.md` must have a token estimate at most 300; global rules cost context every turn.

## Website development
- Public docs are generated only from the main README and pack Markdown. Never copy internal specs/tools into website pages or search.
- Store README illustrations under site/public/images/ and use repository-relative Markdown image links; the importer maps them to raw GitHub source URLs. Author public docs in their repository source. `site/src/content/docs/docs/` is importer-owned generated content; never edit/commit it.
- Node 24 and all website packages stay in site/. Website test, build and check follow the same rule as above; browser, preview and installation need an explicit request. See site/README.md.
- Tests run against real production and isolated fixture builds. Upload only the restored/checked normal site/dist output, never fixtures.
- Feature branches/PRs cannot publish. User confirms Pages settings/default branch and performs push/merge; configuration is not deployment evidence.
