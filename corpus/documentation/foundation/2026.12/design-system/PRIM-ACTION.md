---
id: PRIM-ACTION
type: Component
name: Primary action
status: approved
schemaVersion: '1.0'
---

# Primary action

## tokens

`action.primary` is the fill. `action.label` is the approved verb phrase. Disabled and pending styles come from the same token set so a suppressed action does not look like a second control.

## states

The primitive is either available, pending, or absent. A product component decides eligibility. When the action is absent, the primitive is not mounted. It does not render a disabled control that still looks tappable.
