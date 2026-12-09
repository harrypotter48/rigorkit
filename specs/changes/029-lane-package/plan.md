# Technical plan — 029-lane-package

## Current context
- `install.sh:74` parses `--pack`; packs resolve through `pack_dir` (custom first, `install.sh:62`); `--list` prints stations as "skill" lines (`install.sh:98`); the closing note says "sdd-init skill" (`install.sh:573`).
- The install record is rebuilt by `rec_write` (`install.sh:227-242`) and validated by `record_valid` (`install.sh:181`, twin `lib/common.sh:52`); unknown line types are rejected, so a `lane` line must be allowed in both. `lib/scan.sh:195` writes records without it.
- `lib/doctor.sh` walks project records (`:76-93`) and reports custom packs that shadow official ones (`:42-46`).
- `bin/rigorkit:69-78` dispatches one arm per command; each documented command has `help/<cmd>.txt` and the man page is generated from help (`tools/generate-man.mjs`).
- The software lane table is prose in `packs/sdd/README.md:52-60`; `.rigorkit/project.yaml` is read only by agents (`core-context`).
- The shared test fixtures copy a fixed list of clone entries (`tools/test/rigorkit-fixture.mjs:11`); the new test copies `lanes/` itself instead of editing them.

## Structure by layer / module
| Layer / module | Change | RFs covered |
|---|---|---|
| `lanes/software/lane.yaml` | New: schema, name, description, packs, five departments with stations | RF-1 |
| `lib/lane.sh` | New, sourced: find a lane (custom first), parse the restricted YAML subset, validate against the packs, read/write the project's lane | RF-1, RF-5, RF-6, RF-7, RF-8 |
| `install.sh` | `--lane`, resolution through `lib/lane.sh`, validation before any write, `lane` record line, lanes first in `--list` and the closing note | RF-3, RF-4, RF-5, RF-6, RF-9 |
| `lib/common.sh`, `install.sh` | `record_valid` accepts one `lane` line; `rec_write` keeps the old lane and sets the new one (twins kept equal) | RF-3 |
| `bin/rigorkit`, `help/lane.txt`, `help/rigorkit.txt`, `man/` | New command `lane` (`set`), its help, regenerated man page | RF-8 |
| `lib/doctor.sh`, `help/doctor.txt` | Notice for projects without a lane; custom lane shadow; help wording | RF-6, RF-7, RF-9 |
| `help/*.txt`, `install.sh`, `lib/*.sh` | Words visible to the owner: stations, not skills | RF-9 |
| `packs/sdd/README.md` | Lane table stays, now declared as generated from the definition | RF-2 |
| `tools/test/029-lane.test.mjs` | New tests for every scenario | all |
| `CHANGELOG.md`, `specs/capabilities/factory-lanes/spec.md` | At archive: new contract RF-21 | — |

## Data model
`lane.yaml` is a restricted subset, one construct per line, parsed with awk (no YAML library, no node):
```
schema: 1
name: software
description: one line
packs: [core, sdd, ...]
departments:
  understand: [sdd-init, ...]
  design: [...]
  build: [...]
  verify: [...]
  learn: [...]
```
The record gains one optional line: `lane<TAB><name>`.

## Algorithms
```
lane_find(name): name must match ^[a-z][a-z0-9-]*$ else error;
  custom/lanes/<name>/lane.yaml if it is a regular file (not a link), else <packs-root>/lanes/<name>/lane.yaml, else unknown
lane_validate(file): collect every problem, never stop at the first:
  schema==1, name==folder, description, packs non-empty, exactly the five departments each with >=1 station;
  each pack exists (custom or official); each station is a folder with SKILL.md in one of the lane's packs
  print "lane <name>: <cause>" per problem to stderr; non-zero if any
install --lane: find -> validate -> PACKS=lane packs -> existing flow; --dry-run validates too; --lane with --pack is an error
doctor: for each project record, read <project>/.rigorkit/project.yaml; no `lane:` line -> one notice (not an issue: exit status unchanged)
lane set: project dir must exist ("project directory not found") -> validate lane -> compute new project.yaml -> print diff -> read y/N from stdin -> write
```

## Contracts
- CLI: `install --lane <name>`; `lane set <lane> --project <dir>`; errors on stderr, exit 1 (invalid lane) or 2 (usage).
- Words: the owner-visible texts use factory, lane, department, station; internal identifiers (`SKILL.md`, `skills/`, `fp_skill`, record kind `skill`) stay.

## Decisions
- Restricted YAML parsed in shell over a node YAML parser: install must not require node (harness-settings does, optionally).
- Stations are skill folders only; agents stay specialists listed by their pack, so the definition stays one list per department.
- The lane never overrides rules and holds no gates yet (INV-4, INV-6): rejected a richer schema until a second lane proves it.
- `doctor` notice does not raise the exit status: assuming software is valid behavior (INV-3), and 12 projects would otherwise fail `doctor` forever.
- `lane set` shows the diff and reads y/N from stdin; end of input means no. Rejected: silent write.
- `--lane` + `--pack` rejected as ambiguous, not merged.

## Constitution
No violation. Language: English, as the repository.

## Test strategy
All scenarios in `tools/test/029-lane.test.mjs` as integration tests that run the real `install.sh`, `bin/rigorkit` and `doctor` against a temp HOME (existing fixtures), plus a pure test that compares the README table to the definition and scans owner-visible outputs for the word "skill". RF-9 scans `help/*.txt` and the captured output of `--list`, `doctor`, `install --dry-run` and lane errors.

## Risks and cross-layer
- Record twins: `install.sh:181` and `lib/common.sh:52` must stay equal (checked by `tools/test/010-review.test.mjs:124`); `lib/scan.sh:195` writes records without a lane, which stays valid.
- Rebuilding the record in `rec_write` must keep a lane across `--pack` installs and updates: covered by RF-3 tests and the existing 010/015/017 record tests.
- `lanes/` must ship in releases and staged update roots (`RK_PACKS_ROOT`) and in test clone copies: fixture and `update.sh` staging checked in B2.
- Content ratchet: the new help and README text are counted; the sdd pack is at 14520/14521, so the README only gains one short sentence (B4).
- Man page is generated: `generate-man --check` must pass after `help/lane.txt` is added.
