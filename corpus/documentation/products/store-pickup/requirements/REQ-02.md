---
id: REQ-02
type: Requirement
name: Cancel my reservation
status: approved
schemaVersion: "1.0"
---

# Cancel my reservation

## behavior

The shopper who holds an active reservation can cancel it. Cancellation returns the unit to stock. Another shopper cannot cancel that hold and cannot learn who holds it.

## acceptance

| id | given | when | then |
| --- | --- | --- | --- |
| AC-1 | Alice holds the last jacket | Alice cancels | The hold is cancelled and one unit returns to stock. |
| AC-2 | Alice holds the last jacket | Ben cancels | The hold stays and Ben sees unavailable. |
