# Closure — 027-devbooster-latest
> Date: 2026-12-02 · Owner accepted 2026-12-02 ("Aceptada, archivar") · Branch `feat/027-devbooster-latest`, not merged, no push.

## Outcome
`rigorkit install --with-devbooster` and `rigorkit update` install the latest compatible release of the accepted DevBooster major from the public repository over HTTPS, instead of one pinned commit over SSH. A release is installed only after it builds and answers the `check`, `code-context` and `git-compact` handshakes; a tag that later points to another commit is refused; a new major is announced by `update` and `doctor` and installed only with `--devbooster-version`. HU-21 is done. Current behavior lives in the capability `installer` (RF-18).

## Validation
- Full suite: 942 tests, 938 pass, 0 fail, 2 skipped, 2 todo. Scenario checker: 40; branch trace against `5a590d8`: PASS; content ratchet: no pack grew; `generate-man --check` PASS; `install.sh --with-devbooster --dry-run` in `--project` and `--global`: policy line, nothing written. Frozen boundary by hash in freeze.md (AMEND-027-A, -B and -C, owner-approved).
- Independent read-only review: no high defect; 2 medium and 3 low fixed in `2e7c802`, 2 low left as is.
- Real install from the public repository, run in a temporary HOME on 2026-12-02: `v1.1.0` installed, handshakes answered, second run current, `rules-check` and `harness-hook stop` worked with that engine.
- Not run: a real new major, a moved tag and the update path against a real rigorkit release.

## Deferred
- The `CHANGELOG.md` section for the release that ships this change (written when the release is cut).
- A refused `--version` in a dry run aborts before "done."; `--uninstall-rules --with-devbooster` ignores the DevBooster options (as before).
- Prebuilt or signed DevBooster packages; the release-please workflow of the DevBooster repository (the owner's own work).

## Follow-ups
- Cut the rigorkit release that ships 024 to 027, so `rigorkit update` brings `rules-check`, `harness-hook` and the new DevBooster handling to installed machines.
- Learnings proposed only; none written.
