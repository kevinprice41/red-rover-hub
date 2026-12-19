---
id: FLOW-02
type: DesignFlow
name: Cancel from confirmation
status: approved
schemaVersion: "1.0"
satisfies:
  - REQ-02
  - REQ-03
---

# Cancel from confirmation

## behavior

On the confirmation screen the owner can cancel an active hold. Returning after the deadline shows expired. An unrelated shopper sees the same unavailable page used for a missing reservation. The same screen covers owner cancel and unclaimed-stock release.

## states

| state | actor | screen | action |
| --- | --- | --- | --- |
| held | owner | confirmation | Cancel reservation |
| cancelled | owner | confirmation | Show cancelled |
| expired | owner | confirmation | Show expired |
| denied | other | confirmation | Generic unavailable |

## satisfies

- [REQ-02 · Cancel my reservation](../requirements/REQ-02.md)
- [REQ-03 · Release unclaimed stock](../requirements/REQ-03.md)
