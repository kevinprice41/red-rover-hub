---
id: TASK-resume
type: BuildTask
name: Implement resume draft
status: approved
schemaVersion: "1.0"
implements:
  - SPEC-recovery-api
---

# Implement resume draft

## doneWhen

`resumeDraft` restores an active draft for its owner, returns expiry without fields, and returns unavailable for any other caller. TEST-52 covers REQ-014.AC-1 against that handler.

## order

This is the first build task for the recovery API. There is no earlier task in this product seed.

## implements

- [SPEC-recovery-api · Recovery API](../specifications/SPEC-recovery-api.md)
