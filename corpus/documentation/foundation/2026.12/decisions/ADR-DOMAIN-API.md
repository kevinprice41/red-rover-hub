---
id: ADR-DOMAIN-API
type: PlatformDecision
name: Domain API contract
status: approved
schemaVersion: "1.0"
dependsOn:
  - ADR-OWNERSHIP
---

# Domain API contract

## rule

A domain API owns one bounded set of records, authenticates every public path, and applies ownership before it returns fields or changes state. It does not trust a caller-supplied owner id.

## rationale

Product services that skip authentication or accept an owner id from the request body recreate the same leak in every client. The factory pins the contract so a product decision can conform to it without rewriting the platform rule.

## archetypes

| archetype | obligation |
| --- | --- |
| domain-api | check the caller against the record owner |
| domain-api | require authentication on every public path |
| domain-api | take the caller identity from the authenticated session |

## dependsOn

- [ADR-OWNERSHIP · Record ownership on domain APIs](ADR-OWNERSHIP.md)
