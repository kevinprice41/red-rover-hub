---
id: SPEC-recovery-api
type: Specification
name: Recovery API
status: approved
schemaVersion: "1.0"
realizes:
  - FLOW-03
runsOn:
  - foundation:PLAT-EKS
---

# Recovery API

## outcomes

| state | result | effect |
| --- | --- | --- |
| active | restored | Return saved fields and the last step to the owner. |
| expired | expired | Return the expiry result. Do not restore fields. |
| denied | unavailable | Return the generic unavailable result. Reveal no draft fields. |

## realizes

- [FLOW-03 · Resume from the application list](../product-design/FLOW-03.md)

## runsOn

- [PLAT-EKS · Installed EKS](foundation:PLAT-EKS)
