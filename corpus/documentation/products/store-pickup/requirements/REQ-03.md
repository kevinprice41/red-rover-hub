---
id: REQ-03
type: Requirement
name: Release unclaimed stock
status: approved
schemaVersion: "1.0"
---

# Release unclaimed stock

## behavior

A hold lasts fifteen minutes. At the deadline the unit becomes available to another shopper without action by the original shopper. Releasing an already expired hold must not add a second unit.

## acceptance

| id | given | when | then |
| --- | --- | --- | --- |
| AC-1 | Alice holds the last jacket until 12:15 | Ben checks availability at 12:15 | The unit is available and Alice's hold is expired. |
| AC-2 | Alice's hold already expired and the unit returned | The store reconciles the same hold again | Stock stays at one. |
