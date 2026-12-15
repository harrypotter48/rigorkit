# game — Game production, engine neutral
The game lane reuses the software stations for Understand, Design and Learn, and adds two for iterating on feel and for playtest evidence. Engine specifics live in engine packs such as `godot`.

Use it: `rigorkit install --lane game --agent claude --project <repo>`, then `rigorkit lane set game --project <repo>`.

| Department | Stations |
|---|---|
| Understand | sdd-init, sdd-adopt, sdd-slice, sdd-triage, sdd-context, sdd-spec, sdd-clarify |
| Design | sdd-plan, sdd-tasks |
| Build | sdd-tests, sdd-implement, game-iteration |
| Verify | sdd-verify, game-playtest |
| Learn | sdd-archive |

| Item | Purpose |
|---|---|
| `game-iteration` | Build station: bounded passes inside an approved slice, one experiment per pass, an append-only journal, stop at the owner's budget; `iteration-log.sh` counts passes and the budget |
| `game-playtest` | Verify station: evidence as green, red or pending; a human playtest counts only from the owner's own message; `playtest-status.sh` gives the overall state (exit 2 while pending) |
| `game-playtest-reviewer` | Readonly reviewer of the playtest evidence; the verdict stays pending while the human playtest is pending |

Engine packs add specialists for one engine: [godot](../godot/README.md). Derived material: see [NOTICE.md](NOTICE.md).
