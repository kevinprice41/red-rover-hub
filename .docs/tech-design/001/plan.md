# Implementation plan: 001 Claims-based access control

This plan executes [`design.md`](design.md). It does not replace that design.

Branch: `tech-design/001`

## Order

1. Add document label defaults and treat `labels` as envelope.
2. Verify JWTs and load RBAC access.
3. Enforce access on every `/v1` document path.
4. Add `GET /v1/access/me` and send the UI bearer token.
5. Write the foundation documentation.
6. Update cluster manifests and checks.

Start after `red-rover-rbac` `001` can resolve a subject. Hub tests may stub RBAC until that service is available.

## Work

### Labels

In [`app/src/server/parse.ts`](../../../app/src/server/parse.ts), ignore `labels` with the other envelope keys.

Add a label resolver from [`app/src/server/identity.ts`](../../../app/src/server/identity.ts) addresses:

- foundation defaults, plus registry kind when the collection is registry
- product defaults, plus registry kind when the collection is registry
- union with frontmatter `labels`

Parsed documents expose `labels: string[]`.

### Auth

Replace decode-only [`app/src/server/auth.ts`](../../../app/src/server/auth.ts):

- keep local caller when `REQUIRE_AUTH` is unset
- verify JWKS, `iss`, `aud=document-hub`, `exp`
- read `sub` and environment
- `GET {RBAC_URL}/v1/subjects/{sub}/access`
- apply the same longest-prefix grant and deny rule as the RBAC design

Add settings `TOKEN_AUDIENCE`, `JWKS_URL`, and `RBAC_URL` in [`app/src/server/config.ts`](../../../app/src/server/config.ts).

### HTTP

Update [`app/src/server/service.ts`](../../../app/src/server/service.ts):

- authenticate write refusals after auth, as the design requires authenticate first on `PUT /v1/documents`
- filter products, documents, search, weave, coverage, stage, graph, and updates
- authorize `read` or `write` on resolved labels
- add `GET /v1/access/me` that proxies RBAC access for the caller

Update the validator UI client to send `Authorization`.

### Documentation corpus

Add or enhance:

- `corpus/documentation/foundation/2026.12/decisions/ADR-CLAIMS-ACCESS.md`
- `corpus/documentation/foundation/2026.12/stack/STACK-ACCESS-MGMT.md`
- `corpus/documentation/foundation/2026.12/sdlc/WF-ACCESS.md`
- `corpus/documentation/foundation/platform/env-184/contracts/PLAT-RBAC.md`

Update foundation README indexes and manifest collection lists if those new pages must parse as hub documents. Decision, stack, and workflow collections already exist. Platform contracts already exist.

### Cluster

Set `ISSUER_URL`, `JWKS_URL`, `TOKEN_AUDIENCE`, and `RBAC_URL` on [`deploy/kustomize/base/deployment.yaml`](../../../deploy/kustomize/base/deployment.yaml). Extend `scripts/check-manifests.py` to require those keys.

## Tests

Extend `npm run check` with the eight design cases: unsigned token, Alex vs Blair, Casey write, nested deny, product list filter, labels not a predicate, search intersection.

Keep auth-off self-check behavior for local runs.

## Checks

- `npm run typecheck`
- `npm run check`
- `python3 scripts/check-manifests.py`

## Close-out

After implementation: grill, update `.docs/implementation/`, then open the pull request with sequence `001`, date `2027-01-01`, and title `Claims-based access control`.
