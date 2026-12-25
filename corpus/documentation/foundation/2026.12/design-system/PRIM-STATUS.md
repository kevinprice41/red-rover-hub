---
id: PRIM-STATUS
type: Component
name: Status
status: approved
schemaVersion: '1.0'
---

# Status

## tokens

`status.presentation` selects badge or banner. `status.tone` selects neutral, warning, or critical. Copy comes from the product contract. The primitive does not invent a state name.

## states

The primitive renders one labeled state at a time. It has no action of its own. A product component that extends it supplies the state value and the sentence the person reads. Empty, loading, and error presentations stay inside this primitive so every product status looks like the same family.
