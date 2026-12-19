---
id: ADR-BFF
type: PlatformDecision
name: Browser-facing backend
status: approved
schemaVersion: "1.0"
dependsOn:
  - ADR-DOMAIN-API
---

# Browser-facing backend

## rule

A BFF composes domain APIs for one experience. It forwards the authenticated caller, maps domain results onto the screen contract, and does not become a second owner of the records.

## rationale

Screens need one round trip and copy that matches the flow. If the BFF reimplements ownership or stores a private copy of the draft, the domain API and the screen drift apart.

## archetypes

| archetype | obligation |
| --- | --- |
| bff | forward the authenticated caller to the domain API |
| bff | render only the fields the domain API returned for that caller |
| domain-api | remain the system of record for the operation the BFF calls |

## dependsOn

- [ADR-DOMAIN-API · Domain API contract](ADR-DOMAIN-API.md)
