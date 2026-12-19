---
id: PLAT-CLICKHOUSE
type: StackContract
name: Installed ClickHouse
status: approved
schemaVersion: "1.0"
dependsOn:
  - PLAT-NETWORK
  - PLAT-EKS
---

# Installed ClickHouse

## boundary

The data-plane ClickHouse installation for this environment. It holds product tables, audit, loom, and knowledge. Readers use the semantic gateway. They do not open the database from a product laptop.

## provides

| name | guarantee |
| --- | --- |
| loom | Asserted graph for a published generation. |
| knowledge | Derived findings for that generation. |
| isolation | One environment installation; no shared client database. |

## dependsOn

- [PLAT-NETWORK · Installed network](PLAT-NETWORK.md)
- [PLAT-EKS · Installed EKS](PLAT-EKS.md)
