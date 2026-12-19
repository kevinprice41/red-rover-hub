---
id: STACK-HARNESS
type: StackContract
name: Agent harness
status: approved
schemaVersion: "1.0"
dependsOn:
  - STACK-CONTROL-PLANE
  - STACK-DATA-PLANE
---

# Agent harness

## boundary

The factory workflows, skills, and tools that agents use to read hub documents and propose the next document version. The harness does not write graph edges.

## provides

| name | guarantee |
| --- | --- |
| workflow | An enhancement run starts from a named workflow and records the documents it read. |
| tools | Agents call the knowledge gateway and the document store. They do not open ClickHouse directly. |
| write-scope | A product agent writes only that product prefix. |

## dependsOn

- [STACK-CONTROL-PLANE · Control plane](STACK-CONTROL-PLANE.md)
- [STACK-DATA-PLANE · Data plane](STACK-DATA-PLANE.md)
