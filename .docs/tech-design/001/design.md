# Claims-based access control

## Requirements overview

The Reference Architecture places Hub, Graph, Agent Harness, and now RBAC behind the foundations boundary. Client products reach those applications through the foundations interface. The Foundation Structure tab requires a label and RBAC scheme that is highly enforced.

This enhancement overlays that rule on hub documents:

1. Documents carry nested labels.
2. The caller presents a Keycloak JWT in `Authorization`.
3. Hub verifies the token, loads the caller’s grants, denies, and actions from the RBAC service, and filters reads and writes.
4. Foundation documentation describes the same overlay so client applications can reuse it.

The grant catalog lives in `red-rover-rbac`. Hub does not store user grants. Groups bundle grants. Roles are global actions scoped to those grants. Access is deny by default, with nested deny under a grant.

## Current state

Hub `authenticate` in [`app/src/server/auth.ts`](../../../app/src/server/auth.ts) decodes the JWT payload and does not verify the signature. Cluster Deployment sets `REQUIRE_AUTH=true` and does not set `ISSUER_URL`. Product routes call `authorizeProduct`. Foundation document reads authenticate and do not filter by label. `GET /v1/products` returns every product id. The validator UI sends no bearer token.

Document parse treats unknown array frontmatter as predicates. There is no `labels` envelope field.

There is no RBAC service. Product Role and Permission documents describe product-domain meaning. They are not the platform grant catalog.

Foundation stack page [STACK-ACCESS-MGMT](../../../corpus/documentation/foundation/2026.12/stack/STACK-ACCESS-MGMT.md) says a product reuses platform access management. It does not describe labels, the RBAC service, or nested deny.

## Document labels

Labels are colon-separated paths. Default labels come from the address. Frontmatter `labels` adds labels.

| Resource | Default labels |
| --- | --- |
| Foundation document | `rr:foundation`, `rr:foundation:hub`, `rr:foundation:hub:<collection>`, `rr:class:internal` |
| Foundation registry page | those labels plus `rr:foundation:registry:<kind>` |
| Product document | `rr:product:<productId>`, `rr:product:<productId>:hub`, `rr:product:<productId>:hub:<collection>`, `rr:class:product` |
| Product registry page | those labels plus `rr:product:<productId>:registry:<kind>` |

A requirements document is visible only when the caller’s RBAC access allows `read` on every one of those labels, after nested deny.

```mermaid
flowchart TB
  Root[rr]
  Foundation[rr:foundation]
  Product["rr:product:productId"]
  Class[rr:class]

  Root --> Foundation
  Root --> Product
  Root --> Class
  Foundation --> HubF[hub]
  Product --> HubP[hub]
  HubP --> Collection[collection]
```

## Request flow

```mermaid
sequenceDiagram
  participant Client as Client or UI
  participant Hub as document-hub
  participant KC as Keycloak
  participant RBAC as rbac
  participant Lake as Document lake

  Client->>Hub: Authorization Bearer JWT
  Hub->>KC: JWKS verify
  Hub->>RBAC: GET /v1/subjects/{sub}/access
  RBAC-->>Hub: actions, grants, denies
  Hub->>Lake: load candidate documents
  Hub->>Hub: default labels plus frontmatter labels
  alt action allowed and every label granted and not denied
    Hub-->>Client: document or filtered list
  else
    Hub-->>Client: 403 or omit from list
  end
```

The JWT proves `sub` and environment. It does not carry the grant bundle. Hub setting `RBAC_URL` defaults to `http://rbac.foundations.svc:8080`.

List, search, weave, coverage, stage, and product listing drop documents the caller cannot read. A direct get of a denied key returns 403. Writes require `write` on every document label.

Query results are an intersection:

```text
visible documents =
    documents matching the request filters
  ∩ documents allowed by the caller RBAC access
```

Alex in `GRP-product-a-discovery` with `ROL-reader` sees requirements and evidence. Blair in `GRP-product-a-architecture` with the same reader role sees architecture. A nested deny on architecture hides architecture even when a broader product grant exists.

## JWT contract

When `REQUIRE_AUTH=true`:

- RS256 signature against Keycloak JWKS
- `iss` equals `ISSUER_URL`
- `aud` contains `document-hub`
- `exp` is in the future
- environment claim, when present, equals `ENVIRONMENT_ID`

JWKS URL is `JWKS_URL` when set, otherwise `{ISSUER_URL}/protocol/openid-connect/certs`.

| Claim | Use |
| --- | --- |
| `sub` | lookup key for RBAC |
| `environment` or `red-rover:environment` | environment match |

Local mode with `REQUIRE_AUTH` unset still returns subject `local` and skips RBAC, treating the local caller as fully allowed.

## Hub enforcement

[`app/src/server/auth.ts`](../../../app/src/server/auth.ts) verifies the JWT and loads RBAC access.

```ts
export type Access = {
  sub: string;
  actions: Set<string>;
  grants: string[];
  denies: string[];
};

export function covers(rule: string, label: string): boolean {
  return label === rule || label.startsWith(`${rule}:`);
}

export function labelAllowed(access: Access, label: string): boolean {
  const grant = longestMatch(access.grants, label);
  const deny = longestMatch(access.denies, label);
  if (!grant) return false;
  if (deny && deny.length >= grant.length) return false;
  return true;
}

export function authorize(access: Access, action: string, labels: string[]): void {
  if (!access.actions.has(action) || labels.some((label) => !labelAllowed(access, label))) {
    throw httpError(403, "caller access does not cover the requested labels");
  }
}
```

Keep product-id checks only as a request filter. RBAC is the authority.

| Route | Change |
| --- | --- |
| `GET /v1/status` | remains unauthenticated |
| `GET /v1/products` | return only products whose documents the caller can read |
| product `/v1` routes | filter documents, search hits, weave nodes, and coverage rows |
| `GET /v1/documents` | authorize `read` on resolved labels |
| `PUT /v1/documents` | authenticate first; authorize `write` |
| `GET /v1/ontology` | require `read` on `rr:foundation` unless a narrower ontology label is introduced later |
| graph, search, coverage, updates | drop denied rows |
| `GET /v1/access/me` | proxy the caller access from RBAC for UI and client apps |
| validator UI | send the bearer token |

[`parse.ts`](../../../app/src/server/parse.ts) treats `labels` as an envelope key. `labels` is not a predicate.

```ts
if (["id", "type", "name", "status", "schemaVersion", "labels"].includes(key)) continue;
```

Cluster Deployment sets `ISSUER_URL`, `JWKS_URL`, `TOKEN_AUDIENCE=document-hub`, and `RBAC_URL`.

## Foundation documentation

Add hub documents so client applications can reuse the overlay:

| Document | Purpose |
| --- | --- |
| `corpus/documentation/foundation/2026.12/decisions/ADR-CLAIMS-ACCESS.md` | Decision: JWT identity, RBAC grants, nested labels, deny by default |
| `corpus/documentation/foundation/2026.12/stack/STACK-ACCESS-MGMT.md` | Capability text for groups, roles, grants, denies, and the RBAC service |
| `corpus/documentation/foundation/2026.12/sdlc/WF-ACCESS.md` | Workflow for labeling a resource and assigning a user to a group and role |
| `corpus/documentation/foundation/platform/env-184/contracts/PLAT-RBAC.md` | Installed RBAC contract: resolve, evaluate, deny by default |

`ADR-CLAIMS-ACCESS` rule text:

```text
Every foundation and client entry point verifies the Keycloak JWT from Authorization.
The RBAC service resolves the subject to group grants, personal grants, nested denies,
and global role actions. A query returns only resources allowed by that access.
```

Client documentation states that a product API verifies the same issuer and calls the same RBAC resolve contract. Product world Role documents stay product-domain content.

## New and enhanced

### New

- Nested document labels and frontmatter `labels`
- JWT verification in the hub
- RBAC access load and nested deny evaluation
- `GET /v1/access/me`
- Foundation decision, workflow, stack, and platform contract pages

### Enhanced

- `authenticate` and caller context
- Every `/v1` document, product, search, weave, and write path
- Parse envelope keys
- Cluster Deployment issuer and RBAC settings
- Validator UI Authorization header
- `STACK-ACCESS-MGMT`

### Unchanged

- Lake key grammar and hub ids
- Product write eligibility after authorization
- Product world users, groups, roles, and permissions as domain documents
- Local `REQUIRE_AUTH=false` default

## Data model

Parsed documents gain `labels: string[]`. Hub stores no grant tables. Graph projection copies document labels onto records.

## References needed for implementation

| Artifact | Why |
| --- | --- |
| [`red-rover-rbac/.docs/tech-design/001/design.md`](/Users/kevinprice41/Development/RedRover/red-rover-rbac/.docs/tech-design/001/design.md) | Grant store and evaluation rule |
| [`app/src/server/auth.ts`](../../../app/src/server/auth.ts) | Current decode-only authenticator |
| [`app/src/server/service.ts`](../../../app/src/server/service.ts) | Entry points |
| [`app/src/server/parse.ts`](../../../app/src/server/parse.ts) | Envelope keys |
| [`deploy/kustomize/base/deployment.yaml`](../../../deploy/kustomize/base/deployment.yaml) | Cluster env |
| Graph, harness, GitOps, and local companions | Shared JWT, label, and deploy contract |

## Tests

1. Unsigned token is 401 when `REQUIRE_AUTH=true` and `ISSUER_URL` is set.
2. Alex can read a product-a requirement and cannot read architecture.
3. Blair can read architecture and cannot read requirements.
4. Casey can write a requirement and cannot write architecture.
5. A nested deny hides architecture under a product-a grant.
6. `GET /v1/products` hides products the caller cannot read.
7. `labels` frontmatter does not become a weave predicate.
8. Search returns the intersection of query filters and RBAC access.

## Lint and related checks

- `npm run typecheck`
- `npm run check`
- `python3 scripts/check-manifests.py`, extended to require `ISSUER_URL` and `RBAC_URL`
- Confirm parse ignores `labels`

The useful check is that two readers in different groups receive different document sets, and a nested deny closes a granted tree.
