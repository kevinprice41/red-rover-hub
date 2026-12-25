---
id: ADR-02
type: Decision
name: Record ownership on cancel
status: approved
schemaVersion: '1.0'
archetype: domain-api
informedBy:
- FLOW-02
conformsTo:
- foundation:ADR-OWNERSHIP
- foundation:ADR-DOMAIN-API
- foundation:ADR-PUBLIC-API
- foundation:ADR-BFF
- foundation:ADR-OUTBOX
- WLD-02
governs:
- SPEC-02
constrains:
- OP-02
---

# Record ownership on cancel

## decision

Cancel checks the authenticated caller against the record owner. The public product API requires authentication.

## rationale

ADR-OWNERSHIP, ADR-DOMAIN-API, ADR-PUBLIC-API, ADR-BFF, and ADR-OUTBOX apply to this product.

## consequences

An unauthenticated listener is a runtime finding. The documents stay unchanged until an author edits them.

## informedBy

- [FLOW-02 · Cancel from confirmation](../product-design/FLOW-02.md)

## conformsTo

- [ADR-OWNERSHIP · Record ownership on domain APIs](foundation:ADR-OWNERSHIP)
- [ADR-DOMAIN-API · Domain API contract](foundation:ADR-DOMAIN-API)
- [ADR-PUBLIC-API · Public API authentication](foundation:ADR-PUBLIC-API)
- [ADR-BFF · Browser-facing backend](foundation:ADR-BFF)
- [ADR-OUTBOX · Transactional outbox](foundation:ADR-OUTBOX)
- [WLD-02 · Owner-only cancel](../policies/WLD-02.md)

## governs

- [SPEC-02 · Authorize cancellation and expiry](../specifications/SPEC-02.md)

## constrains

- OP-02
