# Technical plan — 032-growth-lane
> Plan approved and delivered on 2026-12-17. See evidence.md for validation.

## Current context

`lib/lane-def.sh` discovers lane descriptors and `lane_validate` resolves declared stations against skill folders in the listed packs. `install.sh:94` lists lanes through the generic registry. Reuse the schema in `lanes/game/lane.yaml` and follow the conventions in `AGENTS.md` and `specs/constitution.md`. The current plan assumes the existing resolver suffices. Confirm that through the scoped integration checks before claiming compatibility.

## Department plan

| Department and station | Inputs | Method and handoff |
|---|---|---|
| Understand · `growth-research` | Owner's brief and approved sources | Record buyer, problem, keywords, Workana source and date. Hand the evidence and search criteria to Design or use the existing offer if it already covers the request. |
| Design · `growth-offer` | Brief and pilot reference | Define minimum outcome, plan, roles, setup and exclusions. For Ladera, bound the offer to two photos and review/closure by the owner. Mark any unsupported claim pending. |
| Build · `growth-prospect` | Approved offer and Workana listings | Deduplicate by listing ID or canonical URL, filter by source and buyer intent, then draft the brief demo invitation for compatible requests. Preserve questions and discard reasons. |
| Verify · `growth-verify` | Pilot evidence, listing and draft | Check pilot outcome by role for new offers. Check listing status and match each requirement to evidence before releasing a draft for owner review. Return an unresolved requirement to Design, or a product defect to software. |
| Learn · `growth-review` | Run report and owner-supplied outcomes | Summarize observed responses and reasons by query, including useful conversations, objections and payments. Propose search or pilot changes for owner review. |

## Proposed repository structure

- Add `lanes/growth/lane.yaml` and a `growth` pack with the five self-contained `SKILL.md` files. Use the existing descriptor and installer. The pack operates from Markdown inputs and needs no runtime or connector.
- Document setup and all five stations in the pack README. Update the root README, current Factory capability and applicable help in the implementation change. Keep generated site docs out of the diff.
- Use invented data for any shipped examples. Ladera is the owner's first-run case, with the private pilot referenced locally. Keep real Workana report details local.
- Check the pack's measured content and obtain approval for the new baseline when its size is known. Preserve existing baselines.

## Handoff and checks

The Markdown handoff records the offer, version or evidence reference, constraints, query, date, source, requirement match, exclusions, decision and draft or question. Learn uses independently supplied outcomes. Absence of results or evidence is recorded explicitly.

After plan approval, prepare controlled scenarios A1–A7 and A9 with synthetic listings. Verify discovery, five-station mapping and compatibility using existing lane checks and the applicable installer dry-runs in isolated project and global contexts. The approved real search A8 uses Workana's permitted surfaces. If access is unavailable, log the blocker and keep A8 pending. Present the two sets of evidence separately for owner acceptance.
