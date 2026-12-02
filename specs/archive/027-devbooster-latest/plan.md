# Technical plan — 027-devbooster-latest
## Current context
- `lib/devbooster.sh` (102 lines, Bash) pins `version=1.0.0` and `revision=21331c0…`, fetches `git@github.com:…` with `GIT_ALLOW_PROTOCOL=ssh`, builds with `yarn install --immutable && yarn build` in a temporary folder under `~/.dev-productivity-suite`, checks `compatible()` (version, `supports code-context`, `supports git-compact`), moves the folder to `releases/<revision>`, writes the launcher `bin/devbooster` and links `~/.local/bin/devbooster` when free. Accepts only `--dry-run`. It has no test of its own (the only reference in tests is a refusal in `025-harness-review`).
- Callers: `install.sh:555-562` (`--with-devbooster`, dry run prints the script's line) and `lib/update.sh:563-570` (phase 2, when `--with-devbooster` or the launcher exists; phase 1 re-execs the new code with `RK_UPDATE_FROM` and `RK_UPDATE_DEVBOOSTER`, `update.sh:167`). Both print "DevBooster was not refreshed" when the script exits non-zero.
- `rigorkit doctor` (`lib/doctor.sh`) is a read-only report of the clone, the global record and the projects; it makes no network call.
- Helpers that use the engine find it through the launcher and the handshake `supports <name>` returning `devbooster-supports-v1` (`code-context`, `git-compact`, `rules-check`). DevBooster 1.1.0 (tag `v1.1.0`, commit `a45b466…`) answers `supports check`.
- `help/install.txt:15` and `help/update.txt:14` and `README.md:148-163` say "pinned" and "GitHub SSH"/"private repository". Their text is pinned by the 021 fixture (`plain.json`) and by the man-page check.
- Config keys are read with `conf <key>` (`lib/common.sh`); the README must name each key (installer capability RF-13).

## Structure by layer / module
| Layer / module | Change | RFs covered |
|---|---|---|
| `lib/devbooster.sh` | Rewritten: options `--dry-run` and `--version X.Y.Z`; resolves the tag from `git ls-remote`; compatibility check adds `supports check`; tag record; accepted major; newer-major note; HTTPS only | RF-1 to RF-9, INV-1 to INV-4 |
| `install.sh`, `lib/update.sh`, `bin/rigorkit` | New option `--devbooster-version X.Y.Z` (needs `--with-devbooster` on install; on update it implies the refresh) passed to the script; phase 1 hands it to phase 2 by an environment variable | RF-7, RF-8 |
| `lib/update.sh`, `lib/doctor.sh` | After the refresh, `update` prints the newer-major line; `doctor` prints it from the note on disk, with no network | RF-6 |
| `help/install.txt`, `help/update.txt`, `man/man1/rigorkit.1`, `README.md`, `CHANGELOG.md` | Policy, option, notices, trust, mirror key; no SSH | RF-10 |
| `tools/test/027-devbooster-resolve.test.mjs`, `027-devbooster-wiring.test.mjs`, `027-devbooster-docs.test.mjs` (new) | Behavior tests per block with a local bare remote and a stub `yarn` | all |

## Data model
Files under `~/.dev-productivity-suite` (`$base`), written with umask 077:
- `releases/<commit>/` as today (a built release).
- `tags`: lines `vX.Y.Z <40-hex commit>`, appended after a successful install; read to detect a moved tag. Missing or unreadable means "none recorded".
- `major`: one integer, the accepted major; written by a first successful install (the major of the tag) and by `--version`; absent means 1.
- `newer-major`: one line `vX.Y.Z` (the highest tag of a higher major) or absent; written by every resolution that reaches the remote; read by `update` and `doctor`.
Config key `devbooster_remote` (default `https://github.com/harrypotter48/dev-productivity-suite.git`) in `~/.config/rigorkit/config`, for a mirror or a fork; a value that is an absolute local path is fetched with `file` allowed (used by the tests), anything else only with `https`.

## Algorithms
```
devbooster.sh [--dry-run] [--version X.Y.Z]
  validate --version against ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ else exit 2 (RF-8)
  major = contents of $base/major if it is an integer, else 1 ; MIN = 1.1.0 (constant in the script)
  --dry-run: print "Would install or refresh DevBooster at $base (latest v<major>.x, minimum 1.1.0)" ; exit 0   (RF-9, no network)
  need git, node, yarn (yarn and git only when a build is needed)
  tags = git ls-remote --tags -- $remote   # GIT_TERMINAL_PROMPT=0, GIT_ALLOW_PROTOCOL as above
         keep lines "<sha> refs/tags/vX.Y.Z" matching the strict pattern; a "^{}" line gives the commit of an annotated tag
         everything else is dropped silently (INV-3)
  unreachable or empty -> warning "cannot read the DevBooster releases", exit 1 (RF-2)
  newer = highest tag whose major > major ; write or remove $base/newer-major (only when the remote was read)   (RF-6)
  choose:
    --version v: the tag must exist and be >= MIN, else exit 1 with one error (RF-8) ; its major becomes `major` after success
    default:     highest tag with major == accepted and >= MIN ; none -> warning, exit 1 (RF-1, RF-2)
  record check: if $base/tags has "<tag> <other commit>" with other != commit -> error "tag moved", exit 1 (RF-5)
  if releases/<commit> exists and compatible(): refresh the launcher, print "DevBooster <v> is current", exit 0   (RF-3)
  stage = mktemp ; fetch the tag by commit into it ; checkout ; package.json version == tag ; yarn install --immutable && yarn build
  compatible(dir): package version == tag version, `dist/main.js --version` == tag version, supports check, code-context, git-compact answer devbooster-supports-v1   (RF-4)
  on any failure: remove the stage, keep the previous launcher and releases, one message naming the failed step, exit 1
  on success: mv stage -> releases/<commit> ; write the launcher ; append "<tag> <commit>" to tags ; write major (when --version or first install) ; link ~/.local/bin/devbooster when free ; print "DevBooster is ready"
```
`install.sh` and `update.sh` parse `--devbooster-version X.Y.Z`, validate its shape (exit 2), pass `--version X.Y.Z` to the script and, in `update`, hand it to phase 2 as `RK_UPDATE_DEVBOOSTER_VERSION`. After the script, `update` prints `$base/newer-major` as "DevBooster v<x> is available; install it with rigorkit update --devbooster-version <x>" when the file holds a valid tag; `doctor` prints the same line from the file.

## Contracts
- `devbooster.sh` exit codes: 0 installed or current, 1 not refreshed (the callers print the existing warning), 2 usage.
- Messages are fixed text plus a strict version string; nothing else from the remote is printed (INV-3).

## Decisions
- Resolve with `git ls-remote` over cloning: one cheap read to pick a tag, and the fetch by commit afterwards keeps the existing build flow.
- `doctor` reads a note left by `update` over a network call: doctor stays read-only and offline; a stale note only delays the announcement until the next update.
- The remote as a config key over an environment variable: it is documented, useful for a mirror, and gives the tests a local bare remote without a test-only switch in the code.
- The tag record is a plain text file next to the releases over a database or git notes: it is the smallest thing that can detect a moved tag; if it is lost, the next install re-records it (spec RF-5.S1).
- The minimum (`1.1.0`) is a constant in the script, raised by editing it when rigorkit needs a newer feature, not read from the remote.
- No hash pin and no signature check (out of scope); the checks plus the moved-tag refusal replace the pin.

## Constitution
`specs/constitution.md` language en. Changes to `install.sh` need `--dry-run` in `--project` and `--global`; help text changes, so the man page is regenerated and checked. The content ratchet is not affected (no skill or agent text).

## Test strategy
- B1: a local bare repository holds fake DevBooster sources per tag (`package.json` with the version, a committed `dist/main.js` answering `--version` and `supports <name>`), a stub `yarn` on PATH that does nothing, `HOME` in a temporary folder and `devbooster_remote` pointing to the bare repository. One test per scenario RF-1 to RF-5, RF-8, RF-9: highest 1.x chosen, below-minimum and malformed tags ignored, annotated tags, unreachable remote, compatibility failure keeps the previous launcher, moved tag refused, record missing.
- B2: `install.sh --with-devbooster` and `rigorkit update` against the same remote: the option is passed, validated and remembered; dry runs make no network call (the remote is a path that does not exist).
- B3: the newer-major note after an update and the line in `doctor`, including a tag name with control characters.
- B4: static checks of the help, man page and README, and `generate-man --check`.
- Not testable by a script: the real public repository over HTTPS. Covered by the manual run in the completion criteria.

## Risks and cross-layer
- A breaking DevBooster 1.x would be installed automatically: bounded by the compatibility check and by the owner publishing breaking changes as a new major.
- `update` runs from a clone that may be older than this change: phase 1 hands the option to the new code by environment variable, as it already does for `--with-devbooster`.
- Existing tests of update and install (008, 010, 015, 017, 022, 025, 026) and the 021 help fixture: rerun the full suite after B2; the 021 fixture needs an owner-approved amendment when the help text changes.
- The build runs the repository's code on the owner's machine (INV-6): stated in the README.
