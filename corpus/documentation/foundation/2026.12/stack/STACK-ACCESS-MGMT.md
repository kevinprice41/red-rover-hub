---
id: STACK-ACCESS-MGMT
type: Capability
name: Access management
status: approved
schemaVersion: '1.0'
dependsOn:
- STACK-USER-MGMT
---

# Access management

## boundary

Roles, permissions, nested labels, and access policy the platform already provides. The grant catalog lives in the RBAC service. Product Role and Permission documents remain product-domain content.

## provides

| name | guarantee |
| --- | --- |
| authorization | A product reuses platform access management for roles and permissions. |
| labels | Resources carry nested labels such as `rr:product:<productId>:hub:<collection>`. |
| grants | Groups bundle grants. A user may also hold personal grants. |
| denies | A nested deny closes a narrower branch under a grant. Equal length prefers deny. |
| roles | Roles are global actions (`read`, `query`, `write`, `run`, `admin`) scoped to the grants the user holds. |
| resolve | `GET /v1/subjects/{sub}/access` returns effective grants, denies, and actions. |

## dependsOn

- [STACK-USER-MGMT](STACK-USER-MGMT.md)
