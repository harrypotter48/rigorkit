# Closure 023 — Atomic rules write that keeps your original

- Accepted by the owner on 2026-12-22 ("acepto, haz el commit de cierre"), with the two limits below.
- Outcome: rules are written by rename; `.rigorkit.bak` keeps the first content and `.bak.last` the previous one; a failed global run records written rules and finished packs; `update` writes only real instruction files. Version 0.12.3.
- Validation: full suite green at `851770a`; `--dry-run` global and project wrote nothing; security review with nothing high or medium.
- Accepted limits: with two packs that have rules, `.bak.last` holds the intermediate state; a changed `CODEX_HOME` makes `update` warn and fail until the old Codex rules are uninstalled.
- Deferred rows: none.
- Follow-up: shell startup backups keep the old replace behaviour.
