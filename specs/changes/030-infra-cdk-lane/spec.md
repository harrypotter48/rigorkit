# Spec 030 — The infra-cdk lane
> Status: approved · Tier: story · DoD: critical · Owner repo: rigorkit · Affected repos: rigorkit, DevBooster (dev-productivity-suite)
> Origin: HU-28 — `apexedge-infra` (CDK, lambdas, IAM) is deployed by a pipeline on every push to `dev` and nothing is reviewed before it is applied; the software lane proves code with tests, which does not prove that an IAM change is safe.

## Context and goal
The factory has one lane, `software`, and 029 made a lane a package. The first real second lane is the owner's CDK infrastructure. A push already deploys, so the proof that a change is safe must exist before the push. Mechanical facts (wildcards in permissions, widened policies, removed resources, stack size) are found by a script in DevBooster, always the same way; the agent only judges what a script cannot see (is the widening justified, what is the risk and the cost). The lane is built for one project today and is not generalized: variants, several lanes per project and other infrastructure tools wait for more evidence.

## Users / actors
- The owner, who changes lambdas and IAM in `apexedge-infra` and fears IAM most.
- The agent, which runs the stations of the lane and reads the mechanical report.
- DevBooster, which synthesizes the CDK app and checks the template.
- The installer, `doctor` and `lane set`, which already read lanes (029).

## User stories
- H1: As the owner I want a CDK change checked mechanically before I push so that no permission or removal reaches `dev` unseen.
- H2: As the owner I want the dangerous findings to block and the harmless ones to warn so that I only stop for what matters.
- H3: As the owner I want to see the risk, the cost and the way back of each infrastructure change before I accept it so that I decide with evidence.
- H4: As the owner I want to install the lane with the command I already know, `install --lane infra-cdk`, so that a second lane costs a folder and no code.
- H5: As the owner I want everything the factory says to use factory, lane, department and station, never skill.

## Acceptance
`install --lane infra-cdk` installs the lane in a project and `lane set infra-cdk` declares it; a change to the CDK app is checked by `devbooster check` through a rule that synthesizes the template, blocks the cases of INV-2 and warns the cases of RF-3; the stations of Design, Verify and Learn state risk, cost, way back and runbook; when DevBooster or its CDK rule is missing, the evidence is reported as pending and never as green; `apexedge-infra` declares the lane and passes the check.

## Invariants
- INV-1: The five departments are fixed; this lane fills them and removes none (029 INV-1).
- INV-2: Mechanical checks are done by a script, not by the agent. These findings block: an IAM action or resource `*`, a policy that grants more than the previous template, a resource that is removed or changes type, an administrator role, and a stack of 480 resources or more.
- INV-3: The mechanical check never needs AWS credentials or network: it works on the template synthesized locally and on the previous template in Git.
- INV-4: Missing evidence is pending, not green: no DevBooster, an old DevBooster without the CDK rule, or a synthesis that fails never reads as a pass.
- INV-5: Nothing here grants authority: the pipeline, the push and the acceptance stay with the owner; the lane never deploys.
- INV-6: Everything the owner reads speaks of factory, lane, department and station; a skill is only the implementation of a station.
- INV-7: Existing lanes, packs and installs keep working; `software` is unchanged.

## Functional requirements (EARS)
### The lane (H4, H5)
- RF-1: THE SYSTEM SHALL ship the `infra-cdk` lane as one definition, in the same format as `software`, that declares its packs and the stations of each department, and SHALL install and validate it with the commands of 029.
- RF-2: THE SYSTEM SHALL provide the stations of this lane in a pack named `cdk`: one in Design (plan with risk and way back), one in Verify (review of the mechanical report) and one in Learn (runbook); Understand and Build reuse the stations of the SDD pack.
### The mechanical check, in DevBooster (H1, H2)
- RF-3: WHEN `devbooster check` runs in a project that enables the CDK rule, THE DEVBOOSTER SHALL synthesize the CDK app locally, compare the template with the previous one in Git, and report as blockers the findings of INV-2 and as warnings a change of memory, timeout or concurrency of a lambda, a new resource, and a stack of 400 resources or more.
- RF-4: IF the synthesis fails or the previous template is missing, THEN THE DEVBOOSTER SHALL report that the check could not run, with the cause, and SHALL NOT report success.
- RF-5: THE DEVBOOSTER SHALL offer the rule as a preset the project extends, with the thresholds of RF-3 as its defaults.
### The factory uses the check (H1, H3)
- RF-6: WHEN the harness runs `devbooster check` at the end of a turn or before a commit, THE SYSTEM SHALL surface the CDK findings with the same blocker and warning semantics as every other rule, with no new hook.
- RF-7: WHEN a change reaches Verify, THE STATION SHALL present the mechanical report first and then the judgment: whether each widening is justified, the risk, the cost, and the way back; and WHEN the mechanical evidence is missing, THEN it SHALL say it is pending.
- RF-8: WHEN a change is accepted, THE LEARN STATION SHALL update the runbook of the project with what changed and how to undo it.
### Visible language (H5)
- RF-9: THE SYSTEM SHALL describe this lane, its stations and its errors only with factory, lane, department and station, and the lane SHALL appear in the installer listing and in `doctor`.

## Non-functional requirements
- The check adds no network access and no AWS credentials; its running time is the one of the local synthesis.
- The pack `cdk` stays within the content budget: the cost of the new lane is declared, and no existing pack rises above its baseline.
- DevBooster keeps its exit codes and output format; the new rule follows its rule catalog.

## Test scenarios
### RF-1
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-1.H1 | happy | the `infra-cdk` definition | validate it | it passes and lists the five departments with stations |
| RF-1.F1 | failure | the definition names a station no pack provides | validate it | install stops with `error: lane infra-cdk:` and writes nothing |
### RF-2
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-2.H1 | happy | the pack `cdk` | list its stations | one station each for Design, Verify and Learn, named `cdk-<role>` |
| RF-2.E1 | edge | the lane definition | read Understand and Build | they use stations of the SDD pack |
### RF-3
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-3.H1 | happy | a template that adds an IAM action `s3:*` | check | a blocker names the rule, the resource and the line |
| RF-3.E1 | edge | a stack with 400 resources | check | a warning, no blocker |
| RF-3.E2 | edge | a stack with 480 resources | check | a blocker |
| RF-3.F1 | failure | a template that removes a resource | check | a blocker names the removed resource |
### RF-4
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-4.H1 | happy | a CDK app that does not synthesize | check | the result says the check could not run and why, and is not a success |
| RF-4.F1 | failure | no previous template in Git | check | the result says the comparison is missing, and is not a success |
### RF-5
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-5.H1 | happy | a config that extends the preset | check | the thresholds are 400 and 480 |
### RF-6
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-6.H1 | happy | the harness at the end of a turn | a CDK blocker exists | the agent is made to fix it like any blocker |
### RF-7
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-7.H1 | happy | a change with a mechanical report | Verify | the report comes first, then risk, cost and way back |
| RF-7.F1 | failure | no DevBooster installed | Verify | the evidence is pending, not green |
### RF-8
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-8.H1 | happy | an accepted change | Learn | the runbook gets what changed and how to undo it |
### RF-9
| ID | Type | Given | When | Then |
|---|---|---|---|---|
| RF-9.H1 | happy | the installer listing and `doctor` | read | the lane is shown as a lane, and the word skill does not appear |

## Out of scope
- `cdk diff` against the real AWS account and the exact detection of resource replacement (CloudFormation decides it by type); only removals, type changes and fixed-name changes are detected.
- Variants of a lane, several lanes per project, a lane for another infrastructure tool, and unifying infra lanes (deferred until there is more evidence).
- A production environment and its approval flow (it does not exist yet).
- Deploying from the factory; the pipeline stays as it is.
- A new git hook: the end-of-turn hook and the existing commit hook are reused.

## Completion criteria
Tests for the lane, the pack and the install pass in rigorkit; the CDK rule passes its own tests in DevBooster and is released first; `apexedge-infra` declares the lane, extends the preset and passes the check; owner acceptance.

## Questions and answers
1. What do you change and what scares you? → Lambdas and IAM; IAM most, and the configuration of lambdas and of every resource (owner, 2026-12-09).
2. How do you deploy and what do you review today? → The pipeline is deployed once and on change, then every push runs it, in `dev` only; `production` will exist later; nothing is reviewed today (owner, 2026-12-09).
3. What blocks and what warns? → Block: `*` in actions or resources, a widened policy, a removed or replaced resource, an administrator role. Warn: memory, timeout or concurrency of a lambda, new resources; also the size of the stacks (owner, 2026-12-09).
4. Stack size? → Warn at 400 resources, block at 480 (owner, 2026-12-09).
5. When and how does it run? → On the synthesized template, with DevBooster running the synthesis; mechanical analysis in a script, judgment by the agent (owner, 2026-12-09; the exact moment is an assumption below).
6. Scope → One lane `infra-cdk` for the owner now; mechanical checks live in DevBooster; variants and merging infra lanes wait for more data (owner, 2026-12-09).
7. Assumed by the agent, to confirm at approval: stations are `cdk-plan` (Design), `cdk-review` (Verify) and `cdk-runbook` (Learn), with the SDD stations reused elsewhere; the check reuses the end-of-turn hook and the existing commit hook instead of a new pre-push hook; the lane lists the packs `core`, `sdd`, `security` and `cdk`; `.devbooster/config.yaml` of the project is written by the owner or `core-init` with approval, never by the installer; DevBooster releases the rule first (a minor version above 1.1.0) and the installer's minimum is raised afterwards; replacement detection by property is left out because CloudFormation decides it.

## Open questions
- Exact name and shape of the DevBooster rule type and preset (decided in the DevBooster spec, which is written in that repository before its implementation).
- Whether the commit hook is enough or the owner wants a real pre-push hook (answer at approval).

## Delivery evidence
- Pending.
