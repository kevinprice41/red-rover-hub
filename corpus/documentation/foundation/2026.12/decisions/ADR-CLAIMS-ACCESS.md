---
id: ADR-CLAIMS-ACCESS
type: Decision
name: Claims-based access control
status: approved
schemaVersion: '1.0'
dependsOn:
- ADR-PUBLIC-API
---

# Claims-based access control

## rule

Every foundation and client entry point verifies the Keycloak JWT from Authorization.
The RBAC service resolves the subject to group grants, personal grants, nested denies,
and global role actions. A query returns only resources allowed by that access.

## rationale

A JWT proves who the caller is. Grants are user-specific and can change without issuing a new token. Nested labels let a grant open a tree and a deny close a narrower branch. Access is deny by default.

## archetypes

| archetype | obligation |
| --- | --- |
| domain-api | Verify the JWT, resolve RBAC access for `sub`, and filter reads and writes by labels. |
| bff | Forward the caller bearer token. Do not expand grants into the token. |

## dependsOn

- [ADR-PUBLIC-API](ADR-PUBLIC-API.md)
