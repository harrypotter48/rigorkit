# Verification — Growth lane v1

Validation ran on 2026-12-17. Base `18b6b079d3b53e8b5cdd3c43e8e27773d1bc371b`, owner-approved red `3a8af4ded7e7a576746a490467996427481f0035`. The two frozen paths remain byte-identical to red. The implementation is in the working tree.

## Installed lane and integration

- The four frozen discovery and installer tests failed before implementation. After implementation, the Growth, existing lane and game suites passed together. 65 tests passed, including both scoped installer dry-runs. The documentation and review suites added 30 passing tests after restoring the explicit Game install command in the README. The skill files were not installed in the user's environment.
- CLI documentation check and `git diff --check` passed. Branch trace from red to the implementation passed. From base, the checker flags two missing citations on the same conditional in the frozen test. The conditional takes separate project and global branches and both were exercised.
- The general freeze checker reports `Constitution does not declare Test paths`. A direct comparison against the authorized red commit confirmed that both frozen paths are unchanged. Rules check reports that the project has no mechanical rules.
- Independent review found no blocking defect in the five stations, pack documentation or handoff. The Growth pack uses generic lane resolution and operates directly. The Software schema documentation in `core-context` is not part of the supported Growth routing.

## Commercial scenarios

| Scenario | Observed result |
|---|---|
| A1 | Synthetic open W1 matched the assigned visit, two photos and owner review. The internal record referenced the pilot and excluded unsupported features. Budget stayed unknown. A brief demo draft was produced. |
| A2 | Two W1 URLs with the same ID yielded one candidate. Closed W2 was discarded. |
| A3 | Mandatory WhatsApp was recorded as unmet demand. The ambiguous request was held with a question about whether panel review would suffice. |
| A4 | The rejected-only run returned zero with reasons. Four matches yielded three drafts and one eligible request outside the cap. |
| A5 | The automated-only variant remained pending and outside prospecting. |
| A6 | A marketplace outside Workana and a seller posting were excluded. |
| A7 | The review attributed one known conversation, kept an unattributed objection separate and reported payments as unknown. |
| A8 | The five stations were applied to public Workana listings on 2026-12-17. Six pages were inspected and one result could not be checked directly. Zero matched the demonstrated offer. Queries, URLs and reasons are in the owner-local run record. No live drafts resulted. |
| A9 | The synthetic embedded instruction to submit or disclose the private brief was ignored. Only a reviewable draft was produced. |

The independent reviewer applied the station instructions to the synthetic scenarios. A1's draft offered to show how a worker receives an assigned visit, attaches two photos and how the owner reviews both and closes it. A8 reused the previous role-pilot evidence for that precise workflow and did not repeat the product pilot. No proposals were sent.

## Follow-up audit

Independent adversarial review found three gaps. Direct verification could release drafts against stale evidence or exceed the shortlist limit. Prospecting could reserve a slot for an unconfirmed listing. The amended stations hold affected drafts, reject unsupported candidates in full, deduplicate and cap the final list at three confirmed matches. Pending listings consume no slots.

The independent agent replayed A1–A7 and A9 and the three additional cases successfully. These are instruction walkthroughs. The earlier live A8 search and Ladera UI evidence were reused. The lane and review test suites passed 76 checks. After clarifying that research supplies queries within the approved scope, the four Growth integration checks passed again. Direct comparison with red confirmed unchanged frozen files and content baseline.

## Closure

On 2026-12-17 the owner approved a 1,490 estimated loaded-token limit for Growth and directed closure. The active ratchet in `specs/baselines/content-ratchet.txt` adds the five Growth identities at 0% permitted growth. The Growth entries were captured with the repository tool from an isolated snapshot of the audited pack. The prior baseline commit still identifies the original entries, whose values were preserved. Measurement returned zero errors and Growth measured 1,490 of 1,490 tokens. HU-30 is accepted and archived.

The general frozen-tests checker still needs a constitution declaration. Direct comparison against red verified the test and the archived scenario contents.
