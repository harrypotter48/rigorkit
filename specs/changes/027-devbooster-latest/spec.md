# Spec 027 — DevBooster installs the latest compatible release
> Status: approved · Tier: story · DoD: normal · Owner repo: rigorkit · Affected repos: rigorkit
> Origin: HU-21 — now that DevBooster is public, `rigorkit install --with-devbooster` and `rigorkit update` take its latest compatible release instead of one pinned commit, and tell the owner when a new major exists.

## Context and goal
`lib/devbooster.sh` pins DevBooster 1.0.0 to one commit and fetches it over SSH. That release has no `check` command, so the mechanical-rule features of changes 024 to 026 find no engine, and every new DevBooster release needs a manual edit of the pin. DevBooster is now a public repository. The pin existed so the code built on the owner's machine is the code the owner expects; this change keeps that protection with other means: only releases of the accepted major, a compatibility check after building, a record of the commit behind each installed tag, and a refusal when a tag later points elsewhere. A new major is announced, never installed without an explicit option.

## Users / actors
- The owner who runs `rigorkit install --with-devbooster` or `rigorkit update`.
- The helpers that use DevBooster (`rules-check`, `code-context`, `git-compact`).
- `rigorkit doctor`, which reports the state of the install.

## User stories
- H1: As an owner I want `rigorkit update` to bring the latest DevBooster of the major I use, with no manual pin edit.
- H2: As an owner I want to be told when a new major exists and to install it only when I decide.
- H3: As an owner I want a release that does not pass the compatibility check, or a tag that changed, to leave my working DevBooster in place.
- H4: As an owner I want to install an exact version when I need one.

## Acceptance
With a reachable public DevBooster, `rigorkit update` installs the newest `v1.x.y` tag at or above `1.1.0` after it builds and passes the checks, keeps the previous release otherwise, prints one line when a newer major exists (in `update` and in `doctor`), and `rigorkit update --devbooster-version 2.0.0` installs that exact version and makes 2 the accepted major. No SSH, no credentials, nothing written in `--dry-run`.

## Invariants
- INV-1: A release of a major other than the accepted one is never installed without `--devbooster-version`.
- INV-2: Any failure (no network, bad tag, build error, failed check, moved tag) leaves the previously installed and working DevBooster untouched and rigorkit usable.
- INV-3: Only tags matching `vMAJOR.MINOR.PATCH` exactly are considered; nothing from the remote (names, versions) reaches the output unescaped.
- INV-4: The fetch is anonymous HTTPS, never prompts for credentials, and `--dry-run` makes no network call and writes nothing.
- INV-5: Rigorkit works without DevBooster; its helpers keep their fallbacks.
- INV-6: Building a release runs code from the DevBooster repository; this trust is the same as for the owner's own tools and is stated in the README.

## Functional requirements (EARS)
### Resolving and installing
- RF-1: WHEN DevBooster is installed or refreshed, THE SYSTEM SHALL list the tags of `https://github.com/harrypotter48/dev-productivity-suite.git` anonymously and choose the highest `vX.Y.Z` whose major is the accepted major (1 until the owner chooses another) and whose version is at least the minimum `1.1.0` declared by rigorkit.
- RF-2: IF no tag qualifies or the remote cannot be read, THEN THE SYSTEM SHALL print one warning, keep the current install and let `install` and `update` finish as usual.
- RF-3: WHEN the chosen release is already installed and passes the checks, THE SYSTEM SHALL change nothing and say it is current.
- RF-4: WHEN a release is fetched, THE SYSTEM SHALL build it in a temporary folder and install it only if its `package.json` version equals the tag and `dist/main.js` reports that version and answers `devbooster-supports-v1` to `supports check`, `supports code-context` and `supports git-compact`; otherwise it keeps the previous release and says which check failed.
### Tag record
- RF-5: WHEN a release is installed, THE SYSTEM SHALL record the pair tag and commit; IF a later run finds the same tag pointing to another commit, THEN THE SYSTEM SHALL refuse to install it, keep the current install and say which tag moved.
### New major and exact version
- RF-6: WHEN a tag of a higher major than the accepted one exists, THE SYSTEM SHALL print one line naming it in `rigorkit update` and in `rigorkit doctor`, without installing it.
- RF-7: WHEN `--devbooster-version X.Y.Z` is given to `rigorkit install --with-devbooster` or `rigorkit update`, THE SYSTEM SHALL install exactly that tag after the same checks, and from then on accept its major.
- RF-8: IF the given version is not `X.Y.Z`, is below the minimum or does not exist, THEN THE SYSTEM SHALL refuse with one error and change nothing.
### Dry run and wording
- RF-9: WHEN `--dry-run` is given, THE SYSTEM SHALL print what it would do (policy, minimum and accepted major) without network access and without writing.
- RF-10: THE SYSTEM SHALL describe in `help install`, `help update`, the man page and the README the policy, the option, the notices and the trust of INV-6, with no mention of SSH.

## Non-functional requirements
- None new: the resolution is one `git ls-remote`.

## Test scenarios
### RF-1
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | a remote with v1.1.0, v1.2.0, v1.10.0 and v2.0.0 | install | v1.10.0 is chosen |
| RF-1.E1 | edge | tags v1.0.0 and v1.1.0-rc1 only | install | none qualifies (below the minimum, not a plain version) |
| RF-1.F1 | failure | an annotated tag | install | its commit, not the tag object, is the one built |
| RF-1.S1 | security | tags named like `v1.2.0;touch x` or with control characters | install | they are ignored and nothing runs |
### RF-2
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-2.H1 | happy | the remote cannot be reached | update | one warning, the current install stays, update finishes |
| RF-2.E1 | edge | no DevBooster installed and no qualifying tag | install | one warning, nothing created |
| RF-2.F1 | failure | the remote returns garbage | install | treated as none qualifying |
| RF-2.S | n/a — covered by INV-3 | | | |
### RF-3
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-3.H1 | happy | the chosen release is installed and passes | update | "current", nothing rebuilt |
| RF-3.E1 | edge | an older 1.x installed | update | the newer one is installed and the launcher points to it |
| RF-3.F1 | failure | the installed release no longer passes the checks | update | it is rebuilt or replaced, or the failure is reported |
| RF-3.S | n/a — no new input | | | |
### RF-4
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-4.H1 | happy | a release whose checks pass | install | it is installed and the launcher works |
| RF-4.E1 | edge | `package.json` version differs from the tag | install | refused, previous release kept |
| RF-4.F1 | failure | `supports check` is not answered | install | refused naming `check`, previous release kept |
| RF-4.S1 | security | the build fails | install | the temporary folder is removed, the previous release kept |
### RF-5
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-5.H1 | happy | a release installed | the record | the tag and commit are stored |
| RF-5.E1 | edge | the same tag, same commit | update | current, no message |
| RF-5.F1 | failure | the same tag now points to another commit | update | refused naming the tag, current install kept |
| RF-5.S1 | security | the record is missing or unreadable | update | the release is treated as new and recorded |
### RF-6
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-6.H1 | happy | a v2.0.0 tag exists, major 1 accepted | update | one line names 2.0.0, nothing installed |
| RF-6.E1 | edge | only v1.x tags | update | no line |
| RF-6.F1 | failure | the remote cannot be read | doctor | no line and no error |
| RF-6.S1 | security | a tag name with control characters | doctor | it is not shown raw |
### RF-7
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-7.H1 | happy | `--devbooster-version 2.0.0` and a passing v2.0.0 | update | installed, major 2 accepted |
| RF-7.E1 | edge | after RF-7.H1 | update | newer 2.x are taken, a 3.0.0 is only announced |
| RF-7.F1 | failure | v2.0.0 fails the checks | update | previous release kept, major unchanged |
| RF-7.S | n/a — same boundary as RF-4 | | | |
### RF-8
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-8.H1 | happy | `--devbooster-version 1.0.0` | update | refused: below the minimum |
| RF-8.E1 | edge | `--devbooster-version 1.99.0` and no such tag | update | refused: not found |
| RF-8.F1 | failure | `--devbooster-version latest` | update | refused: not X.Y.Z |
| RF-8.S1 | security | `--devbooster-version "1.2.0; rm -rf x"` | update | refused, nothing runs |
### RF-9
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-9.H1 | happy | `update --dry-run` with DevBooster installed | run | a line with the policy, no network, nothing written |
| RF-9.E1 | edge | `install --with-devbooster --dry-run` | run | the same |
| RF-9.F1 | failure | no network | dry run | still succeeds |
| RF-9.S | n/a — nothing is read from outside | | | |
### RF-10
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-10.H1 | happy | the help, man page and README | read | each describes the policy, the option and the notices |
| RF-10.E1 | edge | `generate-man --check` | run | passes |
| RF-10.F1 | failure | any of them | search for "SSH" in the DevBooster wording | none |
| RF-10.S | n/a — documentation | | | |

## Out of scope
- Publishing prebuilt packages or signing releases.
- Setting up releases in the DevBooster repository (the owner's own work).
- `devbooster check --rule <id>` and anything inside DevBooster.
- Pinning to a hash again as an option.
- Windows.

## Completion criteria
- All scenarios tested/green; checker none missing.
- Manual run on the owner's machine: `rigorkit install --with-devbooster` (or update) against the real public repository installs `v1.1.0` or later and `rigorkit script rules-check` finds the engine; or its absence recorded.
- The standard checks pass: full suite, content ratchet, install dry runs in both scopes, `generate-man --check`.

## Questions and answers
1. Pin or latest? → The latest release, not a pinned commit (owner, 2026-12-02).
2. A new major? → Rigorkit says so and does not install it; the owner installs it when decided (owner, 2026-12-02).
3. How does the owner install it? → `--devbooster-version X.Y.Z` (owner, 2026-12-02).
4. Where is the notice? → In `update` and in `doctor` (owner, 2026-12-02).
5. An older 1.x such as 1.0.0? → `update` raises it to the latest 1.x by itself (owner, 2026-12-02).
6. A moved tag? → Refuse and say so (owner, 2026-12-02).
7. Assumed by the agent and confirmed with the spec approval (owner, 2026-12-02, "Aprobada, al plan"): anonymous HTTPS only; the minimum 1.1.0 and the remote declared in `lib/devbooster.sh`; the tag record kept next to the releases under `~/.dev-productivity-suite`; `--dry-run` makes no network call; the accepted major is remembered in the same place.

## Open questions
- None.

## Delivery evidence
- Base `5a590d8` (close of 026); test(red) `3d2ad2d` (44 tests: 40 red, 4 regression guards). AMEND-027-A `50f4249` (021 help fixture, one chmod and one regex in the agent's own tests), AMEND-027-B `f51aa00` (6 tests for the review fixes) and AMEND-027-C `45a453f` (one comment line in the shared fixture), all owner-approved 2026-12-02. Hash boundary in freeze.md (the constitution declares no Test paths).
- Implementation: B1 `lib/devbooster.sh` (commit "B1 devbooster.sh installs the latest compatible release"), B2 and B3 `install.sh`, `lib/update.sh`, `lib/doctor.sh`, `lib/common.sh`, B4 help, man page and README, review fix `2e7c802`. Independent review (read-only agent): no high defect; 2 medium (a silent exit for `--devbooster-version` without a value; a tag record that malformed lines, a missing newline or a link could bypass) and 3 low fixed in `2e7c802`; 2 low left as is (a refused `--version` in a dry run aborts before "done."; `--uninstall-rules --with-devbooster` ignores DevBooster options, as before 027).
- Full suite `node --test tools/test/*.test.mjs`: 942 tests, 938 pass, 0 fail, 2 skipped, 2 todo (run before AMEND-027-C, a comment line). `check-branch-trace --base 5a590d8`: PASS. `check-scenarios --strict`: 40 scenarios. Content ratchet: no pack grew. `generate-man --check`: PASS. `install.sh --with-devbooster --dry-run` in `--project` and `--global`: printed the policy line and wrote nothing.
- Real install (T13), run by the agent at the owner's request on 2026-12-02 in a temporary HOME against the public repository: `lib/devbooster.sh` installed `v1.1.0` (commit `a45b466`); the launcher reported `1.1.0` and answered `devbooster-supports-v1` to `supports check`, `code-context` and `git-compact`; the second run said `is current` without rebuilding; the record held `v1.1.0 a45b466…`, `major` held `1` and there was no `newer-major` note; `--dry-run` printed the policy. With that engine, `rules-check` reported a real blocker (`naming-hooks`) in a project and `harness-hook stop` answered with the `block` decision and the findings. Not run: a real new major, a moved tag and the update path against the real rigorkit release (they need a release of rigorkit).
- Known limits: the build runs code from the DevBooster repository (INV-6); the tag record only detects a moved tag after an install on that machine; `doctor` shows the new-major line from the note of the last `update`, not from the network; the CHANGELOG section is not written.
