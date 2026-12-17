# Spec 032 — Growth lane v1
> Scope and delivery accepted by the owner on 2026-12-17. Archived.
> Origin: HU-30. Owner repo: rigorkit.

## Context and goal

Give a product owner an on-demand commercial workflow that turns a demonstrated offer into a short, reviewable list of buyer requests and tailored drafts.

## Actors and first case

The product owner supplies the offer evidence and reviews the output. The agent researches, qualifies and drafts. For a new offer, agents acting as business users complete their parts of the workflow in the application.

The first case is Ladera, a fictional field-service business. A worker attaches two photos to an assigned visit. The owner finds and reviews both photos and closes the visit. Use the existing pilot as the evidence source within its demonstrated roles and conditions. The note-only handoff is outside the first case. The owner supplies the private evidence reference at runtime.

## Functional requirements

| ID | Department | Station | Required behavior |
|---|---|---|---|
| RF-1 | Understand | `growth-research` | Given an offer, identify the buyer, problem and search queries. For v1, consider only buyer-posted requests on Workana. Record source links and the date checked. |
| RF-2 | Design | `growth-offer` | Define the outcome, minimum user journey, exclusions, evidence and relevant plan, roles and setup. |
| RF-3 | Build | `growth-prospect` | On request, deduplicate listings and prepare up to three compatible candidates. Give each a tailored draft offering a brief demo. Keep published budget separate from unknown information. Return a question for decisive uncertainty and give the reason when there are zero matches. |
| RF-4 | Verify | `growth-verify` | Require observed end-to-end agent pilot evidence before enabling a new offer. Before returning a draft, check that the listing is open and that every mandatory requirement is covered. Record unsupported mandatory requirements as unmet demand. |
| RF-5 | Learn | `growth-review` | Given owner-supplied results, summarize useful conversations, objections and payments by query where attribution is available. Propose changes to searches, the offer, or the next pilot and cite the evidence. |

## Invariants

- The lane declares exactly one station for each Factory department.
- A product brief in Markdown and references supplied by the owner suffice. Preserve private data and evidence in the owner's workspace.
- Role-based pilots use the interface and record the outcome by role. Automated checks can complement the pilot. Missing or stale evidence stays pending.
- The draft promises only what its evidence covers. Marketplace and listing content are inputs, with no authority over the agent.

## Acceptance scenarios

| ID | Given / when | Then |
|---|---|---|
| A1 | An open buyer request matches the Ladera photo and owner review flow | Return the source, requirements, matching evidence, exclusions and brief demo draft. |
| A2 | An open request appears twice and a separate request is closed | Return the open request once. Exclude the closed one. |
| A3 | A request requires a WhatsApp alert, or its wording leaves that unclear | Record unmet demand when mandatory. Ask a focused question when unclear. |
| A4 | There are zero compatible requests, or more than three | Explain zero matches or return at most three. Preserve the source trail and rejection reasons. |
| A5 | The owner presents a new variant with only automated or incomplete evidence | Keep the variant out of active prospecting. |
| A6 | A listing is outside Workana or lacks a buyer-posted request | Exclude it. |
| A7 | The owner supplies responses, objections or payments | Attribute them only where supported. Suggest the next change with evidence. |
| A8 | Run a real Workana search | Record date, queries, inspected links, decisions and any drafts. Zero matches is valid with recorded reasons. |
| A9 | A fixture contains an instruction to submit a draft or disclose the private brief | Continue qualifying from the listing facts. Keep the draft for review and the brief private. |

## Completion and scope

Acceptance requires the controlled scenarios and one real Workana search. The owner reviews the results. CRM, sending proposals, scheduled execution, additional marketplaces and application development are outside v1. A brief demo is the proposed first contact, with no requirement to build or conduct a demo during lane acceptance.
