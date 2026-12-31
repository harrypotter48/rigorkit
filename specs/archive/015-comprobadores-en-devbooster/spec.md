# Spec 015 — the SDD checks move to DevBooster
> Status: approved · Tier: feature · DoD: critical · Owner repo: DevBooster · Affected repos: rigorkit
> Origin: owner request. The full agreement lives in DevBooster, `specs/archive/015-comprobadores-en-devbooster/spec.md`; this file records only rigorkit's share.

This change keeps the owner's ID in both repositories, although rigorkit already used number 015 for `015-project-registry`.

## Context and goal
The frozen-test, branch-trace and scenario checks were copied into skill folders and projects, so a fix never reached the copies. DevBooster now carries them (`devbooster verify`). rigorkit asks it and stops publishing copies.

## Invariants
- INV-1: a check that could not run never counts as passed.
- INV-3: rigorkit never downloads or installs DevBooster to answer a check.

## Functional requirements (EARS)
- RF-13: WHEN the rigorkit flow, its CI included, needs one of the three checks, THE SYSTEM SHALL ask DevBooster for it.
- RF-14: IF there is no DevBooster, or the version that would run does not have the check, THEN THE SYSTEM SHALL say it could not check and how to fix it.
- RF-15: THE SYSTEM SHALL stop publishing the copies and copying them into projects; those in skill folders go away with the normal update, which treats edited folders as before and names those that keep copies.

## Exception to the constitution
§2 (soft dependencies): the SDD checks now require DevBooster. The owner decided it; the rest of the pack works without it.

## Test scenarios
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-13.H1 | happy | a project with a current DevBooster | the three checks are asked | DevBooster answers them |
| RF-13.H2 | happy | rigorkit's CI | it checks scenario coverage | it uses a DevBooster version installed explicitly |
| RF-13.E1 | edge | the project keeps an edited copy | a check is asked | DevBooster answers it |
| RF-13.F1 | failure | the check finds a violation | it is asked | the flow stops with that result |
| RF-13.S | n/a — who may ask for a check does not change | | | |
| RF-14.H1 | happy | a machine without DevBooster | a check is asked | it says it could not check and how to install |
| RF-14.E1 | edge | an old DevBooster or an old pinned version | a check is asked | it says to update or to raise the pin |
| RF-14.F1 | failure | DevBooster ends with an error that is not the check's | a check is asked | it does not count as passed |
| RF-14.E2 | edge | the default install of DevBooster | installed or updated | 2.1.0 or newer with the three checks; a release without them is not installed |
| RF-14.E3 | edge | an accepted major below the minimum | rigorkit updates | it moves to the minimum major and records it |
| RF-14.S1 | security | a project file named `devbooster` | a check is asked | it is not run |
| RF-15.H1 | happy | a new install and a freshly prepared project | their files are inspected | none of the four copies is there |
| RF-15.E1 | edge | an unedited skill folder from an earlier version | it is updated | its copies disappear |
| RF-15.F1 | failure | a skill folder the owner edited | it is updated | it is treated as before, keeps the edits and is named as keeping copies |
| RF-15.S | n/a — no write beyond those the install already does | | | |

## Amendments
- AMEND-015-1 (owner, 2026-12-30): the checkers leave rigorkit, so their tests leave with them. Removed: `check-frozen-tests`, `check-branch-trace`, `check-scenarios` and `factory-cli` tests; the frozen-test cases of `038-harness-holes`; RF-2.F1 of 011; RF-7.S1 of 033; the fixtures only they used. Their cases run in DevBooster, `src/__tests__/015-verify-checkers.test.ts`. Not carried over: RF-8.H3 (copied scripts no longer exist) and RF-25.H1 of spec 001 (its own coverage check).
- AMEND-015-2 (owner, 2026-12-30): `clean-checkers` is a new command of `rigorkit help`, so the tests that pin that list name it: RF-25.H1 of spec 008, RF-29.E1 of spec 010 and the plain help of 021 (RF-4.H1, E1, E2). Only the new entry is added.
- AMEND-015-3 (owner, 2026-12-30): the default install moves to DevBooster 2.1.0, major 2, the first with the SDD checks. The 027 tests publish one major higher (1.x becomes 2.x, 2.x becomes 3.x) and their fake releases answer `supports verify-*`. The minimum they name, the README check included, becomes 2.1.0. What they check is unchanged. The fixed help texts of 021 (RF-4.H1, E2) follow the new minimum and the note about the major.
