# Spec 024 — Reviewers delegate mechanical checks to DevBooster
> Status: approved · Tier: story · DoD: normal · Owner repo: rigorkit · Affected repos: rigorkit
> Origin: HU-18 — the architecture and frontend reviewers and their reference skills check by hand what DevBooster's `check` now checks mechanically.

## Context and goal
`architecture-reviewer` and `frontend-reviewer` verify dependency direction, networking from the UI, naming, suffixes, barrels and folder shapes by reading code. DevBooster's `check` verifies the same things deterministically, with no tokens, from rules each project owns in `.devbooster/`. Keeping both produces duplicated findings and two sources of truth that can disagree (the `frontend-structure` skill teaches `Name/Name.tsx` while a project may require `index.tsx`). The goal is that the project's mechanical rules are the only source for mechanical findings, the reviewers keep only what a rule cannot see, and the callers of the reviewers supply the mechanical result through one `rigorkit script` entry point that also serves any other mechanical tool later.

## Users / actors
- The owner of a project who relies on rigorkit reviewers.
- The calling skills `sdd-implement` and `sdd-verify`, which run project checks before the independent reviewers.
- The two reviewers, which are readonly and do not run commands.
- A project without DevBooster rules.

## User stories
- H1: As an owner I want the reviewers to report the project's mechanical rule findings exactly as the rule engine produces them, so I never see two different answers to the same question.
- H2: As an owner I want the reviewers to spend their effort on what a rule cannot see, so their findings add information instead of repeating the engine.
- H3: As a maintainer I want the reference skills to stop teaching a naming convention that the project's rules already define, so a skill never contradicts a project's configuration.

## Acceptance
In a project that has DevBooster rules, a review of a change reports the engine's introduced blocker findings and the reviewers' own semantic findings in one verdict, and the reviewers no longer report naming, suffix, barrel, folder-shape, dependency-direction or UI-networking findings by themselves. In a project without rules, or when the engine cannot run, the review says so in one line and does not claim a clean verdict. The two reference skills keep their design guidance and point to the project's rules for conventions.

## Invariants
- INV-1: The mechanical check entry point never modifies project files.
- INV-2: The reviewers never run commands; the caller supplies the mechanical result.
- INV-3: A mechanical result that was not produced (unavailable, tool error) is never presented as "no findings".
- INV-4: The entry point does not use the network and does not execute project code.
- INV-5: Text from the mechanical output reaches the terminal without raw control characters.
- INV-6: The entry point name and its output do not assume a specific rule engine, so another tool can be added behind it.

## Functional requirements (EARS)
### Callers supply the mechanical result (H1)
- RF-1: WHEN `sdd-implement` or `sdd-verify` prepares independent review and mechanical rule checking is available, THE SYSTEM SHALL run the mechanical check entry point before the reviewers, with the confirmed base in review mode and without a base in audit mode, and pass its output together with the review input.
- RF-2: IF mechanical rule checking is not available in the project, THEN THE SYSTEM SHALL pass a one-line notice to the reviewers instead of an output and continue the review.
### Entry point (H1)
- RF-3: WHEN the entry point runs, THE SYSTEM SHALL confirm the engine is available, run its check with machine-readable output (limited to the given base when one is given) and print the findings compactly (rule, severity, file and line, message, introduced or pre-existing when known) with the counts per severity.
- RF-4: THE SYSTEM SHALL end the entry point with exit 0 when there is no blocker, 1 when there is at least one blocker, and 2 when the check could not run, printing one line with the reason in that last case.
- RF-5: IF the engine is not installed or the project has no rules, THEN THE SYSTEM SHALL print a one-line notice, end with exit 2 and write nothing in the project.
- RF-6: IF the engine ends with an error (for example an invalid project configuration), THEN THE SYSTEM SHALL print the error's first line and end with exit 2, never as a result without findings.
### Reviewers (H1, H2)
- RF-7: WHEN a reviewer receives the mechanical output, THE SYSTEM SHALL list its findings as produced and count each introduced blocker as a high finding in the verdict, listing warnings and information without counting them.
- RF-8: THE SYSTEM SHALL NOT have the reviewers check dependency direction, networking calls from the UI, file naming, suffixes, barrels, folder shapes or route file structure, because the mechanical rules own them.
- RF-9: THE SYSTEM SHALL keep in `architecture-reviewer` the review of business logic placed in the wrong layer, and keep in `frontend-reviewer` the review of single-use components that should be children of their parent, code shared by two or more components, and logic or state in route files beyond what a rule detects.
- RF-10: IF a reviewer receives a notice instead of a mechanical output, or an output ending with exit 2, THEN THE SYSTEM SHALL repeat the one-line notice, review only its semantic scope and mark the verdict as incomplete.
- RF-11: WHEN the review is an audit with no base, THE SYSTEM SHALL present the mechanical findings as debt by rule, severity, count and worst folders, all as pre-existing.
### Reference skills and docs (H3)
- RF-12: THE SYSTEM SHALL remove from `architecture-boundaries` and `frontend-structure` the naming, suffix and barrel tables and the rejection lists and checklists that are mechanical, keep the design guidance (layers, ports and adapters, order of a new operation, where code belongs), and point to the project's rules for conventions.
- RF-13: THE SYSTEM SHALL describe the new behavior in the README of the architecture, frontend, sdd and core packs and in their copies in the website documentation, and shall not increase the measured content size of any pack.

## Non-functional requirements
- NFR-1: The entry point adds at most 5 seconds over the engine's own run time on a repository of 5,000 files [proposed; measured with the engine installed].
- NFR-2: The measured content of every pack stays equal or shrinks; the architecture and frontend packs shrink.

## Test scenarios
### RF-1
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | project with rules, confirmed base | sdd-verify prepares review | entry point ran with the base before the reviewers and its output reached them |
| RF-1.E1 | edge | audit mode, no base | audit is prepared | entry point ran without a base |
| RF-1.F1 | failure | entry point ends with exit 2 | review is prepared | the caller passes the one-line notice and the review continues |
| RF-1.S | n/a — no new input or boundary: the caller only forwards the entry point's output | | | |
### RF-2
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-2.H1 | happy | project with no rules | review is prepared | the reviewers receive a one-line notice |
| RF-2.E1 | edge | engine installed but no rules in the project | review is prepared | same one-line notice |
| RF-2.F1 | failure | the notice cannot be produced | review is prepared | the review continues and states that the mechanical result is missing |
| RF-2.S | n/a — covered by INV-3 | | | |
### RF-3
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-3.H1 | happy | engine available, findings exist | entry point runs with a base | compact findings with introduced flags and counts |
| RF-3.E1 | edge | no findings | entry point runs | zero counts and exit 0 |
| RF-3.F1 | failure | engine's output is not valid | entry point runs | exit 2 with a one-line reason, no partial findings |
| RF-3.S1 | security | a finding message contains control characters | entry point runs | they are printed escaped |
### RF-4
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-4.H1 | happy | one blocker | entry point runs | exit 1 |
| RF-4.E1 | edge | only warnings | entry point runs | exit 0 |
| RF-4.F1 | failure | the check could not run | entry point runs | exit 2 and one reason line |
| RF-4.S | n/a — no new boundary | | | |
### RF-5
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-5.H1 | happy | engine not installed | entry point runs | one-line notice, exit 2 |
| RF-5.E1 | edge | engine installed, project without rules | entry point runs | one-line notice, exit 2 |
| RF-5.F1 | failure | the project is not a Git repository | entry point runs | one-line notice, exit 2 |
| RF-5.S1 | security | any of the above | entry point runs | no project file is created or changed |
### RF-6
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-6.H1 | happy | invalid project configuration | entry point runs | first error line, exit 2 |
| RF-6.E1 | edge | multi-line error | entry point runs | only the first line is shown |
| RF-6.F1 | failure | engine ends with an unknown exit code | entry point runs | treated as a tool error, exit 2 |
| RF-6.S1 | security | the error text has control characters | entry point runs | printed escaped |
### RF-7
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-7.H1 | happy | output with one introduced blocker | reviewer concludes | the verdict counts one introduced high finding and lists the finding |
| RF-7.E1 | edge | output with only pre-existing blockers | reviewer concludes | listed as pre-existing, not counted as introduced |
| RF-7.F1 | failure | output exit status is 1 but the list is empty | reviewer concludes | the verdict is not clean |
| RF-7.S | n/a — no new boundary | | | |
### RF-8
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-8.H1 | happy | a diff with a reversed import and no engine finding | reviewer reviews | the reviewer does not report the import |
| RF-8.E1 | edge | a diff with `fetch` in a page | reviewer reviews | not reported by the reviewer |
| RF-8.F1 | failure | the engine has no rule for it | reviewer reviews | still not reported; the gap is the project's rule configuration |
| RF-8.S | n/a — no new boundary | | | |
### RF-9
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-9.H1 | happy | a controller calculating a price | architecture-reviewer reviews | reports business logic in the wrong layer |
| RF-9.E1 | edge | a component used only by one parent placed beside it | frontend-reviewer reviews | reports it as a child candidate |
| RF-9.F1 | failure | a component used by two parents placed under one | frontend-reviewer reviews | reports shared code misplaced |
| RF-9.S | n/a — no new boundary | | | |
### RF-10
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-10.H1 | happy | notice instead of output | reviewer concludes | one-line notice and semantic findings, verdict marked incomplete |
| RF-10.E1 | edge | output ending with exit 2 | reviewer concludes | same, with the reason |
| RF-10.F1 | failure | no semantic finding and no mechanical result | reviewer concludes | verdict still marked incomplete |
| RF-10.S | n/a — covered by INV-3 | | | |
### RF-11
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-11.H1 | happy | audit with findings | audit concludes | debt table by rule, severity, count and worst folders |
| RF-11.E1 | edge | audit with no findings | audit concludes | table states zero findings |
| RF-11.F1 | failure | audit without mechanical output | audit concludes | one-line notice and incomplete mark |
| RF-11.S | n/a — no new boundary | | | |
### RF-12
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-12.H1 | happy | the two skill files after the change | read | no naming, suffix or barrel table, no mechanical checklist |
| RF-12.E1 | edge | the layer and "where does this go" guidance | read | still present |
| RF-12.F1 | failure | a project convention that contradicts the former tables | skill read | the skill points to the project's rules and states no convention of its own |
| RF-12.S | n/a — documentation only | | | |
### RF-13
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-13.H1 | happy | the four READMEs and their website copies | read | they describe the entry point and the reviewers' reduced scope |
| RF-13.E1 | edge | content measurement against the baseline | run | no pack grew |
| RF-13.F1 | failure | a README still describes the old behavior | documentation check | the check fails |
| RF-13.S | n/a — documentation only | | | |

## Out of scope
- Hook and permission harness for Claude Code, Codex and OpenCode (HU-19 and HU-20).
- Creating or editing a project's DevBooster rules.
- Adding a second mechanical tool behind the entry point.
- Changing DevBooster itself.
- Reviewers other than the architecture and frontend reviewers (`sdd-reviewer`, security, design).

## Completion criteria
- All scenarios tested/green; checker none missing.
- Manual demo: a review of a change in a project with rules and in one without, with the engine installed and absent.
- The measured content of every pack did not grow.

## Questions and answers
1. Without `.devbooster/`, do the reviewers keep their manual checks? → Notice only (owner, 2026-11-30).
2. When is the harness triggered? → Out of this change; the owner approved the recommendations for HU-19: at the end of the turn, fixing blockers with a retry limit, full check, versioned files (owner, 2026-11-30).
3. Who runs the check for the reviewer? → The caller of the reviewer (owner, 2026-11-30).
4. What is removed from the reference skills? → Only the mechanical parts (owner, 2026-11-30).
5. How do engine findings enter the verdict? → Introduced blockers count as high; warnings and information are only listed (owner, 2026-11-30).
6. What if there is no output or the check fails? → One-line notice and a verdict that is not clean (owner, 2026-11-30).
7. Which command does the caller run? → A `rigorkit script`, not the engine directly, so another tool can later enter by the same path (owner, 2026-11-30).
8. What do the reviewers keep? → Not answered by the owner; assumed from the recommendation: business logic in the wrong layer, single-use components and shared code placement, and logic in routes beyond what a rule detects.

## Open questions
- None. Assumption 8 was confirmed with the spec approval (owner, 2026-11-30); RF-13 and NFR-2 were amended to per-pack growth with the plan approval (owner, 2026-12-01). The entry point is named `rules-check` in the plan.

## Delivery evidence
- Base `f2a972d`; test(red) `6c465cb` (53 tests: 45 red, 8 regression guards; `check-scenarios.mjs --strict`: 52 scenarios covered). AMEND-024-A `c90ee00` (owner-approved 2026-12-01): the tests' PATH left out `node`; two lines, no assertion changed. Details in freeze.md; the standard frozen checker does not apply because the constitution declares no Test paths (hash boundary instead, as in change 022).
- Implementation: B1 `0f4c052` (script), B2 `3742989` (callers), B3 `8f5abff` (reviewers), B4 `d31c139` (skills), B5 `6c73b14` (READMEs).
- Independent review (read-only agent): no high defect; 6 medium and 4 low findings verified. Fixed in code and text (`dc57bfb`, `9b37991`): rules-check from a subdirectory, the escaped newline in the error line, `HOME` unset giving exit 1, findings with missing fields or an inherited severity name, no exit status visible to the reviewer, an unflagged blocker in review mode, callers contradicting themselves about a missing checker, skill descriptions, and the architecture reviewer without layers. Deferred: no cap or per-rule summary in audit mode and no length limit on the error line. Left as is on purpose: the sentence removed from `sdd-implement` is covered by the shared footer. AMEND-024-B `489269d` (owner-approved 2026-12-01) added 11 tests for these fixes.
- `node --test tools/test/024-rules-check.test.mjs`: 64 pass. Full suite `node --test tools/test/*.test.mjs`: 761 tests, 757 pass, 2 skipped, 0 fail (an earlier run had one unrelated `010-check` failure that passed on rerun and in the next full run).
- `check-branch-trace --base f2a972d`: PASS. `check-scenarios --strict`: 52 scenarios covered. Content ratchet: no pack grew (architecture 1640 vs 1653, frontend 955 vs 1238, sdd 14518 vs 14521, core 1164). `install.sh --dry-run` in `--project` (empty temporary project) and `--global`: both finished writing nothing.
- Not run: manual demo with a real DevBooster in a project with rules and in one without; real reviewers following the new text (the static tests only prove the instructions say what was agreed).
