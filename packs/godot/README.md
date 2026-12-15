# godot — Godot 4 specialists for the game lane
Specialists the Build and Verify stations of the game lane call by name. They keep the engine version the project declares in `project.godot` and report a mismatch with the installed editor.

| Item | Purpose |
|---|---|
| `godot-gdscript` | Typed GDScript guidance, version handling and a headless compile check of every script |
| `godot-gdscript-headless-testing` | Test runner and `run_smoke.sh` (POSIX sh): imports, runs with a watchdog, reads the log; exit 0 pass, 1 failure, 2 pending |

Needs only the `godot` binary and `sh`. A smoke pass proves rule logic; the human playtest stays pending. Last verified on Godot 4.8.stable. Derived material: see [NOTICE.md](NOTICE.md).
