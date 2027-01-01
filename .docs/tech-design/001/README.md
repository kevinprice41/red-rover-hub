# 001 Claims-based access control

| Field | Value |
| --- | --- |
| sequence | `001` |
| date | 2027-01-01 |
| title | Claims-based access control |
| supersedes | none |
| baseline | [`.docs/implementation/`](../../implementation/README.md) |
| repository | `red-rover-hub` |
| status | implemented |

Repository history: [`../README.md`](../README.md).

## Requirements artifacts

- User request, 2027-01-01: protect foundation components with a nested claims overlay; drive queries from the JWT in `Authorization`; validate that token with cluster Keycloak; publish foundation documentation in the hub so client applications can reuse the same protection
- User clarification, 2027-01-01: grants are user-specific and stored in the RBAC application; groups bundle grants; roles are global actions scoped to those grants; deny by default with nested deny
- Reference Architecture tab of [`red-rover-foundation/.docs/red-rover-foundation.drawio`](/Users/kevinprice41/Development/RedRover/red-rover-foundation/.docs/red-rover-foundation.drawio)
- Foundation Structure tab of the same file: client applications reach only agents built for their products, through a label and RBAC scheme
- Kubernetes tab of the same file, for the foundations namespace and identity placement
- Current hub auth, HTTP, document parse, and corpus pages under [`.docs/implementation/`](../../implementation/README.md)
- RBAC companion [`red-rover-rbac/.docs/tech-design/001/`](/Users/kevinprice41/Development/RedRover/red-rover-rbac/.docs/tech-design/001/design.md)

## Documents

| Document | Contents |
| --- | --- |
| [design.md](design.md) | Document labels, JWT verification, RBAC enforcement, foundation documentation, tests, lint |
| [plan.md](plan.md) | Execution order for this design |

Companion enhancements for the same change:

- `red-rover-rbac/.docs/tech-design/001/`
- `red-rover-graph/.docs/tech-design/001/`
- `red-rover-agent-harness/.docs/tech-design/001/`
- `red-rover-gitops/.docs/tech-design/003/`
- `red-rover-local/.docs/tech-design/003/`

This repository owns document labels, hub entry-point enforcement, and the foundation documentation client applications reuse. Grant storage and evaluation live in `red-rover-rbac`.
