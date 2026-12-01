# architecture — Layers and extensibility
Reference skills for planning/implementation, plus readonly architecture review.

Lane: none of its own. These are specialists the software lane calls in Verify, using its existing SDD triggers.

| Item | Purpose |
|---|---|
| architecture-boundaries | Layers/hexagonal, ports/adapters, feature order, where code belongs; conventions come from the project's rules |
| architecture-plugin-registry | Registry fallback for closed dispatch; existing plugin lifecycle |
| architecture-reviewer | Diff review or debt audit of business logic in the wrong layer, plus the findings of the project's rules (`rules-check` output supplied by the caller); file:line, severity and verdict |

Every new technical decision needs owner approval. Report reused architectural decisions and their actual repo/vault sources; project rules win. References follow their caller's stage/stop. Project constitution/AGENTS.md/architecture docs win; otherwise infer layers from code, never impose missing layers incidentally.

With sdd installed, implementation and verification launch the enabled reviewers together and pass architecture-reviewer the approved slice/block diff, fixing introduced highs and listing others; verification supplies the full change diff and cannot declare fulfillment with introduced highs. Mechanical findings (dependency direction, UI network calls, naming, folders) come from the project's rules through `rigorkit script rules-check`, which the caller runs before the reviewers; without a result the verdict is incomplete. Without this pack, SDD reports the missing reviewer and performs its own checks.

Ask for "audita la arquitectura de src/" to get debt by rule, counts and worst cases. On request, save under Architecture debt (legacy "Deuda de arquitectura") in module baseline.
```bash
./install.sh --pack architecture,sdd --agent claude --project ~/code/my-repo
```
