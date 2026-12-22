# Spec 023 — Atomic rules write that keeps your original
> Status: approved · Tier: story · DoD: critical · Owner repo: rigorkit · Affected repos: rigorkit
> Origin: HU-17 — follow-up of 022 (threat-model §5; plan R6, R8, R11).

## Context and goal
A global rules write truncates the instruction file before refilling it (`install.sh` `apply_rules`), and every later write with different content replaces `<file>.rigorkit.bak`. An interrupted write followed by a re-run can lose the user's instructions and the only copy of them.

## Users / actors
Users running `rigorkit install`, `--uninstall-rules` or `rigorkit update` over their instruction files.

## User stories
- H1: As a user I want a failed or repeated rules write never to lose my instructions.

## Acceptance
After an interrupted or repeated write, the instruction file holds either its old or its new content, and the original is still on disk.

## Invariants
- INV-1: An instruction file is never observable empty or partial because of rigorkit.
- INV-2: An existing `<file>.rigorkit.bak` is never replaced.
- INV-3: Text outside the rigorkit markers stays byte-equal; a user's own `<file>.bak` is never touched.
- INV-4: A backup or temporary file is never more readable than the original.

## Functional requirements (EARS)
### Write and backup (H1)
- RF-1: WHEN rigorkit changes an instruction file, THE SYSTEM SHALL write a temporary file with an unpredictable name in the target's folder and rename it over the real file, keeping its mode and any symbolic link.
- RF-2: IF any step before the rename fails, THEN THE SYSTEM SHALL leave the file unchanged, remove the temporary file and report the failure.
- RF-3: WHEN no `<file>.rigorkit.bak` exists, THE SYSTEM SHALL save the file there before the first change.
- RF-4: WHEN `<file>.rigorkit.bak` exists and the file is about to change, THE SYSTEM SHALL keep it and save the current content as `<file>.rigorkit.bak.last`.
- RF-5: THE SYSTEM SHALL apply RF-1 to RF-4 to install, rules removal and update.
### Failure and update checks (H1)
- RF-6: IF a run fails after writing some files, THEN THE SYSTEM SHALL record the rules already written and the packs that finished, and not the skills or agents of the unfinished pack; this applies to the global record, a failed project run records nothing.
- RF-7: IF a `rules` record line names a file that is not that agent's instruction file, or a broken link, THEN `rigorkit update` SHALL write nothing there and report it.

## Non-functional requirements
Bash installer and POSIX sh CLI, no new dependency.

## Test scenarios
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | file with user text | rules install | new content, same mode |
| RF-1.E1 | edge | file is a symbolic link | rules install | link kept, target replaced |
| RF-1.S1 | security | link planted at a guessable temporary name | rules install | not followed |
| RF-2.F1 | failure | write or rename fails | rules install | file byte-equal, no temporary left |
| RF-3.H1 | happy | no backup yet | first change | backup equals the original |
| RF-4.H1 | happy | backup exists | second change | backup unchanged, `.last` equals previous content |
| RF-4.E1 | edge | file emptied by an earlier failure | re-run | original backup intact |
| RF-4.S1 | security | original mode 600 | change | both backups 600 |
| RF-5.H1 | happy | recorded global rules | update, then removal | same backup behaviour |
| RF-6.F1 | failure | second file cannot be written | multi-agent install | first file recorded |
| RF-6.E1 | edge | second pack fails | install of two packs | first pack recorded, second not installed in the record |
| RF-4.E2 | edge | `.bak` is a symbolic link | change | link kept, previous content in `.last` |
| RF-6.E2 | edge | project install dies | run | project record keeps its version |
| RF-7.S1 | security | record names another file | update | file byte-equal, reported |

## Out of scope
Shell startup backups (`tools/install-remote.sh`, `lib/startup.sh`), harness settings files, a restore command, preserving hard links.

## Completion criteria
- All scenarios green via `devbooster run test`.
- `--dry-run` in `--project` and `--global` writes nothing; real install in a temporary HOME.
- README documents both backup files; `VERSION` patch bump.

## Questions and answers
1. One backup or two? → two: the original and `.last` (owner, 2026-12-22).
2. Is an existing `.rigorkit.bak` the original? → yes, it is kept as such (owner).
3. Shell startup backups? → a later story; the `backup()` copies differ on purpose (owner).
4. Partial pack after a failure? → not recorded, only finished packs and written rules; keeps 010 RF-23.F1 (owner).

## Open questions
None.

## Delivery evidence
- Red: `test(red)` commits; amendments AMEND-023-1 and AMEND-023-2.
- Full suite green (`devbooster run test`, exit 0) at `851770a`, run by the agent at the owner's request (2026-12-22).
- `--dry-run` in `--global` and `--project`: exit 0, no file written.
- Security review: nothing high or medium; two low fixed. Accepted as is, pending owner acceptance: `.last` holds the intermediate state when two packs have rules; a changed `CODEX_HOME` makes `update` warn and fail until the old Codex rules are uninstalled.
