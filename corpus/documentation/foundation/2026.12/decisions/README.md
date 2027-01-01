# Foundation decisions

Factory rules a product architecture decision conforms to. Each file names the archetypes it binds and the obligation those archetypes owe.

| Id | Name | Depends on |
| --- | --- | --- |
| [ADR-OWNERSHIP](ADR-OWNERSHIP.md) | Record ownership on domain APIs | — |
| [ADR-DOMAIN-API](ADR-DOMAIN-API.md) | Domain API contract | ADR-OWNERSHIP |
| [ADR-BFF](ADR-BFF.md) | Browser-facing backend | ADR-DOMAIN-API |
| [ADR-OUTBOX](ADR-OUTBOX.md) | Transactional outbox | ADR-DOMAIN-API |
| [ADR-PUBLIC-API](ADR-PUBLIC-API.md) | Public API authentication | — |
| [ADR-CLAIMS-ACCESS](ADR-CLAIMS-ACCESS.md) | Claims-based access control | ADR-PUBLIC-API |

`ADR-OWNERSHIP` and `ADR-DOMAIN-API` both list `domain-api` with the obligation to check the caller against the record owner.
