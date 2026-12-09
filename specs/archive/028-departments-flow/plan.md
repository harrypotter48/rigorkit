# Technical plan — 028-departments-flow
## Current context
- `packs/core/rules.md:4` holds the only always-loaded department line ("Factory: entry=department + actions; exit=result + approval/next department").
- `packs/sdd/README.md:33-49` stage table has Stage/Skill/Role/Gate/Approval, no Department; `:55-66` station table is the only mapping and has no department names.
- Skill headers at line 5 already read `# Stage N · <Department>`; `sdd-explain` and `sdd-resume` say "Caller department"/"Current department"; agents say `Department: Build|Verify|caller` at line 7.
- `AGENTS.md` (repo, "Factory departments, lanes and packs") and `packs/sdd/skills/sdd-init/templates/AGENTS.md` carry the user-facing update rule.
- `specs/capabilities/factory-lanes/spec.md` RF-1 defines the departments and the lane.

## Structure by layer / module
| Layer / module | Change | RFs covered |
|---|---|---|
| `tools/test/028-departments.test.mjs` | new toolkit test: rules text, README columns and lane table, declarations, resume wording, same rule in three places | RF-1..RF-5 |
| `packs/core/rules.md` | replace the Factory clause with the five names, the open/close format and the ID-as-reference rule | RF-1 |
| `packs/sdd/README.md` | Department column in the stage table; lane table (department → stations) with the lane-defines sentence | RF-2 |
| `packs/sdd/skills/sdd-resume/SKILL.md`, `sdd-explain/SKILL.md` | resume reports department then stage and the next from the lane table; both headers keep the caller/current wording | RF-3, RF-4 |
| `AGENTS.md`, `packs/sdd/skills/sdd-init/templates/AGENTS.md` | same rule, same wording | RF-5 |

## Data model
None.

## Algorithms
The test reads files and asserts text; the declaration check is: skill header line matches `· (Understand|Design|Build|Verify|Learn|Caller department|Current department)`, agent has `Department: (Understand|Design|Build|Verify|caller)`.

## Contracts
None; no CLI output changes.

## Decisions
- A toolkit test over a new CLI command: it runs in the existing suite and adds no surface to the installed tool (spec Q6).
- Test preparation in Build, as the repository rules already state.
- One lane table in the SDD README over a new file: the README is already the pack's contract and the only file the agent loads for the method.
- Rule wording stays in the three existing homes (core rules, repo rules, init template), never a fourth.

## Constitution
`specs/constitution.md` read: English content, no new surfaces, tests via `node --test`. No violations.

## Test strategy
All scenarios are automated text/structure checks in the one test file (unit). Manual: owner reads the three texts at acceptance.

## Risks and cross-layer
- Content measurement: core rules and the SDD README grow slightly; the new core text replaces an existing clause so net growth is small; the content check runs in verify (tasks B2).
- Existing tests that match the old Factory clause or the README table: grep `tools/test` for them before editing (task T3, T4).
- Installed copies need reinstall (stated in the SDD README); no migration.
