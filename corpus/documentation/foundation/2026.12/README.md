# Factory release 2026.12

Opinionated platform knowledge shipped with every client at this factory release.

| Collection | Class | Index |
| --- | --- | --- |
| [decisions/](decisions/README.md) | Decision | Ownership, domain API, BFF, outbox |
| [stack/](stack/README.md) | Capability | Control plane, data plane, harness, observability |
| [sdlc/](sdlc/README.md) | Workflow | Discovery, design, architecture, and enhancement |
| [design-system/](design-system/README.md) | Component | Status and primary action |
| [registry/](registry/README.md) | Agent, Skill, Tool, RegistryWorkflow | Platform factory agents, including discovery, design, and architecture. Tools stay optional: an agent names the tools it may use |
| [ontology/](ontology/) | Foundation ontology | `manifest.yaml`, `types.yaml`, `relations.yaml`, `vocabulary.ttl`, `shapes.ttl`, `policy.ttl`, and versioned objects under `objects/` |

[manifest.yaml](manifest.yaml) names the identity pattern, vocabulary, types, and collection id patterns.
