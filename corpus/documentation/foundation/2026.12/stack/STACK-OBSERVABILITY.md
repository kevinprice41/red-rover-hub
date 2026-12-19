---
id: STACK-OBSERVABILITY
type: StackContract
name: Observability
status: approved
schemaVersion: "1.0"
dependsOn:
  - STACK-CONTROL-PLANE
  - STACK-DATA-PLANE
---

# Observability

## boundary

Metrics, logs, traces, and the production signals a release is measured by. Observations land in the environment stores. They are not copied into hub documents as edges.

## provides

| name | guarantee |
| --- | --- |
| metrics | A release can name a measure and read its value for the environment it shipped to. |
| logs | Workload logs stay in the environment and keep the request identity. |
| traces | A domain operation can be followed from the edge to the service that owns it. |

## dependsOn

- [STACK-CONTROL-PLANE · Control plane](STACK-CONTROL-PLANE.md)
- [STACK-DATA-PLANE · Data plane](STACK-DATA-PLANE.md)
