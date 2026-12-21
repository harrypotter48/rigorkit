# Plan 034
Spec approved; no new decisions.
- B1 hook: `devboosterReady` tries `$HOME/.dev-productivity-suite/bin/devbooster` then `devbooster`; first that answers `supports run` is used (RF-1, RF-2).
- B2 doctor: `lib/doctor.sh` per project, after the lane note: if a DevBooster (managed then PATH) answers `supports run`: no `run` task in `.devbooster/config.yaml` → warning naming core-init; tasks declared → for `.claude` / `.codex` folders lacking `rigorkit script harness-hook` in settings.json / hooks.json → warning with `rigorkit install --harness --agent <a> --project <quoted path>`. Warnings only, exit unchanged, nothing written (RF-3..RF-5). Update help/doctor.txt and regenerate the man page.
- B3 core-init skill: propose `.devbooster/config.yaml` from declared scripts, exact diff, approval, omit undeclared tasks (RF-6, RF-7); trim core text to keep the ratchet at 0%.
- B4 close: VERSION 0.12.1, CHANGELOG.
