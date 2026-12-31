# Identity

`parseKey` returns an address or null. Hub id is `doc:<corpus>:<scope>:<localId>`.

Address fields: `corpus`, `scope`, `collection`, `localId`, `className`, `key`.

## Skip rules

- Leading slashes are stripped.
- Any key ending in `README.md` returns null.
- Keys under `documentation/projections/` return null.
- Foundation paths whose fourth segment is `ontology`, or whose last segment is `manifest.yaml`, return null.
- Unknown collections return null.
- Keys that are not `documentation/...` return null.
- `documentation/clients/` and `documentation/industries/` return null. Those trees hold ontology files and the client design-system source. They are not hub documents.

## Foundation grammar

| Key | Class | Scope |
| --- | --- | --- |
| `documentation/foundation/<release>/<collection>/<id>.md` | foundation collection class | release |
| `documentation/foundation/<release>/registry/<kind>/<id>.md` | registry class | release |
| `documentation/foundation/platform/<revision>/contracts/<id>.md` | Capability | revision |
| `documentation/foundation/platform/<revision>/registry/<kind>/<id>.md` | registry class | revision |

Foundation collections: decisions Decision, stack Capability, sdlc Workflow, design-system Component, contracts Capability.

Foundation registry: components Component, agents Agent, skills Skill, solutions Capability, tools Tool, workflows RegistryWorkflow, scripts Script.

## Product grammar

| Key | Class |
| --- | --- |
| `documentation/products/<product>/product.md` | Product |
| `documentation/products/<product>/registry/<kind>/<id>.md` | product registry class |
| `documentation/products/<product>/<collection>/<id>.md` | product collection class |

Product collections and classes:

| Collection | Class |
| --- | --- |
| design-system | DesignSystem |
| clients | Client |
| industries | Industry |
| policies | Policy |
| organizations | Organization |
| groups | Group |
| users | User |
| roles | Role |
| permissions | Permission |
| features | Feature |
| objectives | Objective |
| journeys | Journey |
| interactions | Interaction |
| preferences | Preference |
| outcomes | Outcome |
| discovery | DiscoveryRun |
| evidence | SourceEvidence |
| requirements | Requirement |
| product-design | DesignFlow |
| components | Component |
| domain | DomainOperation |
| services | Service |
| architecture | Decision |
| specifications | Specification |
| interfaces | Interface |
| work | BuildTask |
| implementations | Implementation |
| verifications | Verification |
| changes | Change |
| releases | Release |
| observations | Observation |

Product registry: components, agents, skills, tools, workflows, scripts. Product registry has no solutions kind.

Ontology reference Markdown under `documentation/products/<id>/ontology/reference/` does not match the product grammar and is not a hub document.

## Write eligibility

`isProductWrite(key, productId?)` is true only when `parseKey` returns a product address and the optional product id matches the scope. Design-system product keys are product writes at this layer. The service then refuses them.
