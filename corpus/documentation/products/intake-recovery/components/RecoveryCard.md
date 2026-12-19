---
id: RecoveryCard
type: ComponentContract
name: Recovery card
status: approved
schemaVersion: "1.0"
extends:
  - foundation:PRIM-STATUS
---

# Recovery card

## states

| state | eligibility | renders |
| --- | --- | --- |
| active | signed-in owner of an active draft | status, saved-step summary, and Resume application |
| expired | signed-in owner of an expired draft | expiry message and no resume action |
| denied | any caller who is not the owner | generic unavailable and no draft fields |

## extends

- [PRIM-STATUS · Status](foundation:PRIM-STATUS)
