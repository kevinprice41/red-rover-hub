# Factory platform registry

This section is the platform registry that ships with every client at this factory release. Each file is a hub document. The projector reads the folder and writes the graph. Installed-platform entries live on the platform revision. Customer solution entries live under the product.

| Folder | Class | What it designs |
| --- | --- | --- |
| [agents/](agents/) | Agent | Factory agents a run may pin |
| [skills/](skills/) | Skill | Instruction text those agents load |
| [tools/](tools/) | Tool | Gateway, document, workspace, and verify tools. An agent names the tools it may use |
| [workflows/](workflows/) | RegistryWorkflow | Executable workflow recipes |
| [scripts/](scripts/) | Script | Approved calculations |
| [components/](components/) | Component | Design-system components |
| [solutions/](solutions/) | Capability | Factory solutions |

`harnessId` names the executable capability in the harness. The hub document is the design. The [executable catalog](../../../../registry/) contains the version a run dispatches. The harness uses that catalog for local source runs and image builds.

## Product discovery

The [discovery workflow](workflows/WFL-DISCOVERY.md) uses these skills with the [discovery agent](agents/AGT-DISCOVERY.md).

- [Frame opportunity](skills/SKL-FRAME-OPPORTUNITY.md)
- [Plan discovery research](skills/SKL-PLAN-DISCOVERY-RESEARCH.md)
- [Plan product requirements](skills/SKL-PLAN-PRODUCT-REQUIREMENTS.md)

## Product design

The [design agent](agents/AGT-DESIGN.md) uses the [design workflow](workflows/WFL-DESIGN.md) and the skills for interpreting the brief, designing workflows and components, and consulting the client design system.
