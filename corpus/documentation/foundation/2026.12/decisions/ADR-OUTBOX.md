---
id: ADR-OUTBOX
type: PlatformDecision
name: Transactional outbox
status: approved
schemaVersion: "1.0"
dependsOn:
  - ADR-DOMAIN-API
---

# Transactional outbox

## rule

A domain API that publishes a fact writes the record change and the outbox row in the same commit. A consumer reads the outbox. It does not infer the fact from a later query of the record.

## rationale

A resume, cancel, or release that updates stock and then fails to publish leaves the rest of the platform looking at a stale world. The outbox keeps the commit and the event together.

## archetypes

| archetype | obligation |
| --- | --- |
| domain-api | write the outbox row in the same commit as the record change |
| worker | consume the outbox; do not poll the record table for the same fact |

## dependsOn

- [ADR-DOMAIN-API · Domain API contract](ADR-DOMAIN-API.md)
