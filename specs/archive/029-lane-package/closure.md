# Closure — 029-lane-package
> Date: 2026-12-09 · Owner accepted 2026-12-09 ("sube la version y archivalo") · Branch `feat/029-lane-package`, not merged, no push.

## Outcome
The lane is a package the factory reads: `lanes/software/lane.yaml` lists its packs and maps the five departments to stations. `install --lane <name>` installs by lane and records it, validation runs before any write (also with `--dry-run`) and errors are never silent, owner lanes in the custom folder replace official ones, `doctor` flags a project with no declared lane, `rigorkit lane set <lane> --project <dir>` declares one with a diff and confirmation, and everything the owner reads speaks of factory, lanes, departments and stations.

## Validation
- Full suite 995 tests (one unrelated flaky failure in `010-check RF-4.F1` that passed twice in isolation), scenario checker 36, branch trace PASS, content measurement sdd 14520 (budget 14521), `generate-man --check` PASS, real-clone `--dry-run` smoke.
- Independent read-only review: no blocking defect; three low findings left (links under `custom/packs`, `--rules-only` recording the lane, no-newline diff note).
- Not run: formal `sdd-reviewer` review; `check-frozen-tests` (no Test paths); `update` with a lane install beyond the existing record tests.

## Deferred
- Several lanes per project (`lanes:` list, `lane add/remove/list`, `--lane a,b`, lane chosen per change at triage); needs an owner-approved `test(amend)` for RF-3/RF-7/RF-8. Noted in the vault inbox.
- README sentence naming `lane.yaml` (content budget), budget rebaseline and dedupe.
- Decisions to confirm: `doctor` notice keeps its exit status; `lane set` reads y/N from stdin; `--lane` with `--pack` is refused.

## Follow-ups
- Cut the release that ships 029 (0.10.0).
