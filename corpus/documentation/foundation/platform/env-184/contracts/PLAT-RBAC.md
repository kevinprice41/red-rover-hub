---
id: PLAT-RBAC
type: Capability
name: Installed RBAC
status: approved
schemaVersion: '1.0'
dependsOn:
- PLAT-IDENTITY
- PLAT-CLICKHOUSE
---

# Installed RBAC

## boundary

Grant catalog, nested deny evaluation, and the resolve contract this environment installed. Keycloak remains the identity provider.

## provides

| name | guarantee |
| --- | --- |
| resolve | `GET /v1/subjects/{sub}/access` returns the subject grants, denies, and role actions. |
| evaluate | `POST /v1/evaluate` allows a resource only when the action is held and every label is allowed. |
| deny-by-default | A missing grant denies. A nested deny longer than the grant denies. Equal length denies. |
| catalog | Admin callers manage users, groups, roles, grants, and denies. |

## dependsOn

- [PLAT-IDENTITY · Installed identity](PLAT-IDENTITY.md)
- [PLAT-CLICKHOUSE · Installed ClickHouse](PLAT-CLICKHOUSE.md)
