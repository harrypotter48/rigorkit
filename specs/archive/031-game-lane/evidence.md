# Evidence 031-game-lane (manual runs)
Run by the agent on 2026-12-14, macOS, Godot 4.8.stable.official, throwaway fixture project declaring `config/features` 4.3 (outside the repo). Not a human playtest and not the personal project.

| Check | Command | Result |
|---|---|---|
| Runner passes | `sh run_smoke.sh <fixture>` with two passing tests | `smoke: pass - 2 passed`, exit 0; version line "project 4.3, editor 4.8 ... mismatch" |
| Runner fails | one wrong expectation | `FAIL one is two: expected 2, got 1`, exit 1 |
| Hang | a test awaiting a 100 s timer, `GODOT_SMOKE_TIMEOUT=3` | `timed out after 3s`, exit 1 |
| Failed `assert()` | `assert(false)` in a test | engine error line `SCRIPT ERROR: Assertion failed`, exit 1 (the 4.7 "hang" claim was not reproduced; labelled unverified) |
| Runner not `res://` | relative path | `pending`, exit 2 |
| Compile check, clean | `godot --headless --script check_scripts_compile.gd` | `scripts checked: 2, broken: 0`, exit 0 |
| Compile check, broken | script with `var x := max(1, 2)` | `BROKEN res://broken.gd`, exit 1 |
| Compile check, empty | project without `.gd` files | `scripts checked: 0`, exit 2 |

Pending (owner): install the game lane into the personal Godot project, run one approved iteration and the smoke, and see the playtest stay pending (spec completion criteria). Frozen-tests checker: cannot run, the constitution declares no Test paths.
