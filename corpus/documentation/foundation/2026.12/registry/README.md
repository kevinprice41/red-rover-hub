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

`harnessId` names the executable capability in the harness. The hub document is the design. The harness registry is the version a run dispatches.
