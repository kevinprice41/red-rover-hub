# Auth

`authenticate` in `app/src/server/auth.ts`:

1. If `REQUIRE_AUTH` is not true, return caller `subject=local`, `environmentId=ENVIRONMENT_ID`, `products={"*"}`, empty `token`, and `localAccess()`. That access has `sub=local`, actions `read`, `query`, `write`, `run`, `admin`, grant `rr`, and no denies. Grant `rr` covers every `rr:` label, so the local caller is fully allowed.
2. If the header is missing or does not start with `bearer ` (case-insensitive), throw 401 `missing bearer token`.
3. Verify the JWT with `jose`. Empty `ISSUER_URL` is 401 `issuer is required`. JWKS URL is `JWKS_URL` when set, otherwise `{ISSUER_URL}/protocol/openid-connect/certs`. Verification requires RS256, `iss` equal to `ISSUER_URL`, `aud` containing `TOKEN_AUDIENCE` (default `document-hub`), and a future `exp`. Any verification failure is 401 `invalid bearer token`. The remote JWKS set is cached per URL for the process lifetime.
4. Read environment from `environment` or `red-rover:environment`. If that value is non-empty and not equal to `ENVIRONMENT_ID`, throw 403 `environment mismatch`.
5. Read products from `products` or `product_scope`. A string is split on commas.
6. Load access with `GET {RBAC_URL}/v1/subjects/{sub}/access`, forwarding `Authorization: Bearer <token>`. Empty `RBAC_URL` is 503 `RBAC_URL is required`. RBAC 401 is 401 `rbac rejected the caller token`. Any other non-OK response is 503 `rbac access resolve failed`.
7. Return the caller. Missing `sub` becomes `unknown`. An empty product set still passes `authorizeProduct`; RBAC labels are the authority for document access.

`authorizeProduct` allows `*`, the requested product id, or an empty product set. Otherwise it throws 403 `product scope does not include the requested product`.

## Label evaluation

`covers(rule, label)` is true when the label equals the rule or starts with `rule:`.

`grantFor` takes the longest grant that covers the label, and also the longest grant nested under that label. A grant on a child path therefore covers the parent labels of that path.

`labelAllowed` requires a grant. A deny whose length is greater than or equal to the chosen grant hides the label. `allowed(access, action, labels)` requires the action and every document label. `authorize` throws 403 `caller access does not cover the requested labels`.

```mermaid
flowchart TB
  Token[Bearer JWT]
  JWKS[JWKS RS256]
  RBAC["GET /v1/subjects/{sub}/access"]
  Labels[document labels]
  Token --> JWKS
  JWKS --> RBAC
  RBAC --> Eval[action plus every label]
  Labels --> Eval
  Eval --> Allow[allow]
  Eval --> Deny[403 or omit from list]
```

## Where auth runs

`GET /v1/status` does not authenticate. Every other `/v1` route authenticates. `PUT /v1/documents` authenticates before write-eligibility refusals. `PUT /v1/ontology` still returns 403 for a foundation key before it authenticates.

Product routes call `authorizeProduct`. After authentication:

- `GET /v1/access/me` returns the caller `sub`, sorted `actions`, `grants`, and `denies`.
- `GET /v1/products` keeps a product only when at least one of its documents is readable.
- Product library, stage documents, graph, search, coverage, validation, updates, and generation use a weave filtered to documents the caller can `read`.
- `GET /v1/documents` authorizes `read` on the parsed labels. A denied key is 403.
- `PUT /v1/documents` authorizes `write` on the parsed labels.
- `GET /v1/ontology` requires `read` on `rr:foundation`.
- `GET /v1/products/:id/ontology` requires `read` on `rr:product:<id>`.
- `PUT /v1/ontology` requires `write` on `rr:product:<id>`.
- `POST /v1/products/:id/project` authenticates and authorizes the product. It does not check a write action.

Health, `/api/session`, `/api/docs`, and the UI shell do not authenticate.

`createService` maps thrown 401, 403, and 400 to that status. A thrown 503 from RBAC becomes 500 with the same message.

## Gateway forwarding

Graph client calls forward the incoming `Authorization` header when it is present. Projection requests do not.

## Cluster and UI

Cluster Deployment sets `REQUIRE_AUTH=true`, `ISSUER_URL`, `JWKS_URL`, `TOKEN_AUDIENCE=document-hub`, and `RBAC_URL` from the ConfigMap.

The validator `api.ts` client reads `sessionStorage` key `rr.token`. When that value is non-empty, requests send `Authorization: Bearer <token>`. The UI does not write that key. `GET /v1/status` still succeeds without a token.

## Self-check tokens

The check starts a local JWKS and RBAC mock, signs RS256 tokens, and asserts:

- an unsigned token is 401
- Alex (`user-184`) can read a product-a requirement and cannot read architecture
- Blair (`user-185`) can read architecture and cannot read requirements
- Casey (`user-186`) can write a requirement and cannot write architecture
- a nested deny hides architecture under a product-a grant
- `GET /v1/products` hides products the caller cannot read
- search hits stay inside the caller grant

The later HTTP self-check requests do not send Authorization, so they run with `REQUIRE_AUTH` unset and the fully allowed local caller.
