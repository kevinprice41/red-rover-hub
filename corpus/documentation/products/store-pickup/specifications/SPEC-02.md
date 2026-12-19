---
id: SPEC-02
type: Specification
name: Authorize cancellation and expiry
status: approved
schemaVersion: "1.0"
realizes:
  - FLOW-02
runsOn:
  - foundation:PLAT-EKS
---

# Authorize cancellation and expiry

## outcomes

| state | result | effect |
| --- | --- | --- |
| held | cancelled | Return one unit when the owner cancels. |
| held | expired | Return one unit when the deadline has passed. |
| foreign | unavailable | Leave inventory unchanged. |

## realizes

- [FLOW-02 · Cancel from confirmation](../product-design/FLOW-02.md)

## runsOn

- [PLAT-EKS · Installed EKS](foundation:PLAT-EKS)
