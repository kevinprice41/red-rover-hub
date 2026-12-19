---
id: FLOW-03
type: DesignFlow
name: Resume from the application list
status: approved
schemaVersion: "1.0"
satisfies:
  - REQ-014
uses:
  - RecoveryCard
---

# Resume from the application list

## behavior

The applicant opens the application list, sees the recovery card for a draft they own, and resumes an active draft at the last saved step. Expired and denied states stay on the same card.

## states

| state | actor | screen | action |
| --- | --- | --- | --- |
| active | owner | applications | Resume application |
| expired | owner | applications | Read the expiry message |
| denied | other | applications | See generic unavailable |

## satisfies

- [REQ-014 · Resume an active draft](../requirements/REQ-014.md)

## uses

- [RecoveryCard · Recovery card](../components/RecoveryCard.md)
