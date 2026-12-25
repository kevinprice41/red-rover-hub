# Product design agent

**Status** — Proposed for review

## Objective

Given product requirements and discovery evidence, the design agent should use the client’s design system and component catalog to produce a usable design in the hub. The user can ask for a product workflow, an enhancement to an existing experience, or a new front-end component directly. The deliverable is a design document that explains the user experience, the relevant system behavior, and the criteria for implementation.

The implementation centers on three changes: store client design guidance in the hub, catalog existing and proposed components there, and update the official registry skills and workflow to use those documents. Preview rendering, token compilation, front-end code generation, and UI changes are outside this proposal.

## What the hub stores

| Record | Content and ownership |
|---|---|
| Client design system | Store a versioned client-owned document with semantic colors and their values, typography, spacing, layout guidance, interaction states, accessibility guidance, and links to approved visuals. Products sharing the same client system reference the same version. Foundation primitives remain available as common guidance. Verify the existing scope and lookup path before choosing the client document’s collection. |
| Existing component | Record purpose, anatomy, variants, states, interaction and accessibility behavior, and applicable design-system references. Include the front-end library, export, version, and example when known. Keep one authoritative component identity and make it discoverable through the catalog. |
| New component proposal | Author a component contract with its intended users, requirement or discovery rationale, anatomy, inputs, events, state ownership, content rules, responsive behavior, and acceptance examples. Track design review separately from implementation availability. An approved design can still be awaiting implementation. |
| Product workflow | Use the existing DesignFlow document. Describe the persona’s evidence-backed goals and constraints, the user’s steps, the screens or components involved, the system’s responses, and recovery behavior. Link the requirements it specifies and the components it uses. Capture any unresolved dependency, such as a service that cannot yet distinguish two states. |

**Example.** A client can document `color.action.primary` with its approved value and usage guidance. A component design can specify “Use `color.action.primary` for Save when the user can submit.” The agent reads and cites the stored guidance directly. It can also cite the shared primitive that defines when an action is pending or absent. [Primary action primitive](../corpus/documentation/foundation/2026.12/design-system/PRIM-ACTION.md)

## How the registry guides a design run

| Design task | Skill behavior and existing tools |
|---|---|
| Understand the brief | Use `query_stage` to identify selected requirements and `get_document` to read their full bodies and the pinned client system. Follow linked discovery or evidence only when a specific design question remains unanswered. Identify the actor, desired outcome, acceptance criteria, and gaps. Use the existing caller interaction for a decision that materially changes the design. |
| Design a workflow | Map each consequential user action to its visible result and the system state or permission that controls it. Cover failure and recovery where relevant. Use existing knowledge links to identify affected flows and components. Record persona assumptions and cite supporting evidence. |
| Reuse, extend, or design a component | Use `registry.query` and `registry.get` to find existing contracts, then read the matched documents. Explain why the selected component fits, what an extension changes, or what original interaction the new design provides. A direct component brief may produce just one component proposal. A workflow may reuse every component it references. |
| Review and save | Present the consequential choices to the caller using the existing interaction mechanism. Apply feedback, select the documents the task calls for, and submit their authored bodies through `document.propose`. Return accepted document IDs and report rejected proposals separately. |

Put the instructions in the official foundation registry. Update the design agent, workflow, and write-design skill along with their hub-owned executable declarations. Keep design policy in the skills. Use the existing hub document structure and typed links for authorship and discovery. [Design agent](../corpus/documentation/foundation/2026.12/registry/agents/AGT-DESIGN.md) · [Design workflow](../corpus/documentation/foundation/2026.12/registry/workflows/WFL-DESIGN.md) · [Write-design skill](../corpus/documentation/foundation/2026.12/registry/skills/SKL-WRITE-DESIGN.md) · [Document contract](design.md)

## Implementation plan

1. **Seed the hub records.** Choose one client system and one existing product component. Record their owners, versions, usage guidance, and relationship. Use a real library reference where available. Confirm a scoped lookup finds the applicable client system and excludes another client’s private records.
2. **Align read access.** Add discovery and evidence to the design-stage reads in the hub, graph, and executable declaration. Test retrieval of the actual document bodies, including the selected client design system. Change lookup code only if existing scoped reads cannot resolve the required document. [Hub stage definitions](../app/src/shared/stages.ts) · [Graph stage definitions](../../red-rover-graph/src/redrover_graph/stages.py) · [Executable declaration](../corpus/registry/agents/factory.design.json)
3. **Update the registry skills and workflow.** Teach the agent to interpret discovery, design workflows, consult the library, and author original components. Replace the current instruction to write both a flow and a component with output selection based on the user’s goal. Verify the published registry and the executable plan resolve the same skills and tools.
4. **Verify selective document writes.** The current factory writer iterates declared write types and builds generic draft bodies. Make the smallest generic change needed to persist the selected documents with their actual authored content. Check the hub receipt per document and read the saved content back. Keep this behavior independent of product and design policy. [Factory writer](../../red-rover-agent-harness/src/redrover_harness/factory_docs.py)
5. **Run the two acceptance cases below** through the normal design workflow and inspect the resulting hub documents. The first tests reuse and preservation of behavior. The second tests original component design.

## Acceptance cases

**Enhance an existing workflow.** Start with the saved-record requirement, its discovery evidence, the applicable client design system, and the existing record card. The agent identifies the owner’s goal, explains active, expired, and denied behavior, and maps each relevant criterion to a flow state. The saved flow cites the card and client guidance. If the card covers the interaction, the run creates no duplicate component. [Requirement](../corpus/documentation/products/product-a/requirements/REQ-01.md) · [Existing flow](../corpus/documentation/products/product-a/product-design/FLOW-01.md) · [Record card](../corpus/documentation/products/product-a/components/CMP-01.md)

**Design a new component.** Supply a separate hypothetical brief asking for a Resume summary that tells a returning owner what changed. The agent saves a component proposal covering its anatomy, data inputs, actions, keyboard behavior, style references, changed and unchanged states, and fallback when history is unavailable. It distinguishes the proposed behavior from existing service capabilities. The catalog shows the design’s review status and that implementation is pending.

**Completion check.** Starting from the source IDs, a reviewer can retrieve the accepted design from the hub, trace its choices to the requirement, evidence, and client system, and tell which components exist and which require implementation.

## Implemented behavior

The version 2 design workflow selects requirements using `input.requirementIds` or attached `input.hubIds`. A single available requirement can be selected automatically. With several candidates the run asks the caller to select. A standalone component brief can set `input.standaloneBrief` to true.

Products can pin a client design document using `clientId` and `designSystem` in product frontmatter. The source lives at `documentation/clients/<clientId>/design-system/<id>.md`. The graph projects a product-scoped read view with the client source as its anchor. The Product A Northwind guide is a draft sample with proposed values. Products without a pin continue using foundation primitives.

The agent can request additional available component contracts and linked evidence with a question. The harness saves selected authored drafts and reports individual receipts. The previous workflow version remains available for pinned runs. A configured model is required for authored design generation. Automated tests exercise the interaction using a simulated model.
