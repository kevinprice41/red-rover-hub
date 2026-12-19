---
id: OP-resumeDraft
type: DomainOperation
name: Resume draft
status: approved
schemaVersion: "1.0"
allocatedTo:
  - SVC-recovery
constrainedBy:
  - ADR-007
  - foundation:ADR-DOMAIN-API
---

# Resume draft

## entity

ApplicationDraft

## operation

resumeDraft

## effect

When the authenticated owner resumes an active draft, restore the saved fields and the last step. When the draft is expired, return expiry and change nothing. When the caller is not the owner, return unavailable and reveal no fields.

## allocatedTo

- [SVC-recovery · Recovery service](../services/SVC-recovery.md)

## constrainedBy

- [ADR-007 · Draft ownership on resume](../architecture/ADR-007.md)
- [ADR-DOMAIN-API · Domain API contract](foundation:ADR-DOMAIN-API)
