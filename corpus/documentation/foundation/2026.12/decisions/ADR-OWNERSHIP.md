---
id: ADR-OWNERSHIP
type: PlatformDecision
name: Record ownership on domain APIs
status: approved
schemaVersion: "1.0"
---

# Record ownership on domain APIs

## rule

A domain API checks the caller against the record owner before it reads or mutates the record. A missing record and a foreign record return the same unavailable result.

## rationale

A caller who can guess or paste an identifier must not learn whether another person owns the record, and must not change that record. Ownership is a platform rule so every product applies the same check.

## archetypes

| archetype | obligation |
| --- | --- |
| domain-api | check the caller against the record owner |
| bff | forward the authenticated caller identity; do not invent an owner |

## dependsOn

This decision is a root platform rule. Later decisions may depend on it.
