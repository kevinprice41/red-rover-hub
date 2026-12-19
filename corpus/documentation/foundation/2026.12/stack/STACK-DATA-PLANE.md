---
id: STACK-DATA-PLANE
type: StackContract
name: Data plane
status: approved
schemaVersion: "1.0"
dependsOn:
  - STACK-CONTROL-PLANE
---

# Data plane

## boundary

The document store, ClickHouse, and the private paths those stores use. Product services read and write through installed contracts, not through ad-hoc buckets.

## provides

| name | guarantee |
| --- | --- |
| document-store | Hub documents and product objects live in the environment lake with version ids. |
| clickhouse | One installation holds product, audit, loom, and knowledge for that environment. |
| private-path | Data-plane traffic stays on the environment network. |

## dependsOn

- [STACK-CONTROL-PLANE · Control plane](STACK-CONTROL-PLANE.md)
