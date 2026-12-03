# frontend — React / Next.js structure
A reference and readonly reviewer for component placement, shared code and route logic.

Lane: none of its own. These are specialists the software lane calls in Verify, using its existing SDD triggers.

| Item | Purpose |
|---|---|
| frontend-structure | Composition-only routes; `presentation/pages/<X>Page/`; one folder per component with single-use children inside it; shared/; names and barrels come from the project's rules |
| frontend-reviewer | Placement, shared code and route logic findings introduced/pre-existing or debt, plus the findings of the project's rules (`rules-check` output supplied by the caller) |

Project constitution/AGENTS.md conventions win; new technical decisions need owner approval and reused agreements must be reported with their sources. A correct folder layout does not establish compliance with instance-level behavior. Layer direction belongs to [architecture](../architecture/README.md).
With sdd, implementation/verification launches the enabled reviewers together and passes frontend-reviewer the diff only for .tsx/.jsx/app/ changes. The caller runs `rigorkit script rules-check` first; naming, suffixes and exports are the project's rules, and without a result the verdict is incomplete. SDD still works without this pack and performs its own relevant checks.
Ask for "audita la estructura del front de src/". Requested saved debt uses module baseline Frontend debt (legacy "Deuda de frontend").
```bash
./install.sh --pack frontend,architecture,sdd --agent claude --project ~/code/my-repo
```
