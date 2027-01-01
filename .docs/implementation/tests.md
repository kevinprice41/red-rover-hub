# Tests

There is no separate unit-test runner. `npm run check` executes `app/src/server/self-check.ts` against the live lake. `npm run typecheck` runs web and server TypeScript. CI also builds and parses manifests.

## Current results

Working tree after this review:

- `npm run typecheck` passed
- `npm run check` passed with `documents: 142`, `productAEdges: 315`, `productBUnmet: []`, `updates: 1`
- `npm run build` passed
- `python3 scripts/check-manifests.py` printed `parsed 6 manifests`

## What the self-check covers

Identity and writes:

- FLOW-01 is a DesignFlow
- Product writes are allowed
- Foundation document and foundation ontology writes are rejected
- Projection writes are rejected
- Discovery cannot write architecture

Weave and seed:

- Product-a pin factory `2026.12`, client `CLI-01`, industry `IND-01`
- REQ-01, USR-01 typed `RecordOwnerUser`, CLI-01, WLD-01, ADR-OWNERSHIP, AGT-01, SKL-QUERY-REGISTRY, TOL-BEDROCK-INVOKE
- Product-b REQ-02, CMP-02, SCR-02
- Client design system readable on product-a and isolated from product-b
- Neighborhood from SYM-01 reaches CMP-01 through `implements`
- Product-a unmet requirements empty

Parse, labels, and auth:

- `applyLink` adds a `specifies` edge
- Default product labels and frontmatter `labels` union onto the parsed document
- `labels` frontmatter is not a weave predicate
- Unsigned bearer is 401 when auth is required
- RS256 tokens against a local JWKS and RBAC mock: Alex reads requirements and is denied architecture; Blair reads architecture and is denied requirements; Casey writes a requirement and is denied an architecture write; a nested deny hides architecture; `GET /v1/products` hides unreadable products; search hits stay inside the caller grant

HTTP, with `HUB_NO_LISTEN=1` and auth off:

- Status, library, discovery stage, design-system read and foreign 404
- Foundation write, foundation ontology write, predicate redefine, RecordOwner object write and version snapshot
- Client ontology composition of `CLI01Term` and `RecordOwnerUser`
- Coverage, product graph, neighborhood, structure, traverse, symbol, updates, project with projector unset
- POST `/v1/edges` is 404

## Side effect

The check writes product-a `RecordOwner` with `note: self-check`. The seed currently stores version 2. A repeat check keeps that version because the body is unchanged.

## Gaps

The suite does not start a gateway, projector, or S3 lake. It does not run hydration. The auth-off HTTP calls do not send Authorization. The suite does not call a live Keycloak or the cluster RBAC service. It does not assert `GET /v1/access/me`.
