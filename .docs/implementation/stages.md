# Stages

`STAGES` in `app/src/shared/stages.ts` defines discovery, design, and architecture.

| Stage | Name | Agent | Harness id | Workflow |
| --- | --- | --- | --- | --- |
| `discovery` | Product discovery and requirements | `AGT-DISCOVERY` | `factory.discovery` | `WFL-DISCOVERY` |
| `design` | Product design | `AGT-DESIGN` | `factory.design` | `WFL-DESIGN` |
| `architecture` | Product architecture | `AGT-ARCHITECTURE` | `factory.architecture` | `WFL-ARCHITECTURE` |

Unknown stage ids throw listing the three ids. The HTTP stage route returns 400 `unknown stage` before that throw.

## Discovery

Reads: product, clients, industries, policies, organizations, groups, users, roles, permissions, features, objectives, journeys, interactions, preferences, outcomes, discovery, evidence, requirements, observations, implementations.

Writes: clients, industries, policies, organizations, groups, users, roles, permissions, features, objectives, journeys, interactions, preferences, outcomes, discovery, evidence, requirements.

Foundation collections: none.

Registry kinds: agent, skill, tool.

Predicates: operatesIn, holds, represents, appliesTo, derivedFrom, constrains, informs, belongsTo, memberOf, assumes, grants, interactsWith, provides, supports, experiences, prefers, resultsIn.

## Design

Reads: product, clients, industries, policies, organizations, groups, users, roles, permissions, features, objectives, journeys, interactions, preferences, outcomes, requirements, discovery, evidence, design-system, product-design, components, registry/components.

Writes: product-design, components.

Foundation collections: design-system.

Registry kinds: agent, skill, tool, component.

Predicates: specifies, uses, extends, realizes.

## Architecture

Reads: product, clients, industries, policies, organizations, groups, users, roles, permissions, features, objectives, journeys, interactions, preferences, outcomes, requirements, product-design, components, architecture, specifications, interfaces, domain, services.

Writes: architecture, specifications, interfaces, domain, services.

Foundation collections: decisions, stack, contracts.

Registry kinds: agent, skill, tool, solution.

Predicates: informedBy, conformsTo, governs, constrains, constrainedBy, allocatedTo, usesTechnology, realizes, realizedBy, specifies.

## Membership

`documentInStage` is true when the collection is in the stage reads, including foundation collections on a read, or when envelope `stage` equals the stage id.

A document write with `stage` is refused with 403 when the collection is not in that stage's writes.

Hub discovery reads and writes include world collections that the graph stage contracts do not list.
