---
id: SVC-recovery
type: Service
name: Recovery service
status: approved
schemaVersion: "1.0"
constrainedBy:
  - ADR-007
runsOn:
  - foundation:PLAT-EKS
---

# Recovery service

## archetype

domain-api

## repository

red-rover/intake-recovery

## constrainedBy

- [ADR-007 · Draft ownership on resume](../architecture/ADR-007.md)

## runsOn

- [PLAT-EKS · Installed EKS](foundation:PLAT-EKS)
