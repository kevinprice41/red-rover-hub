# Auth

`authenticate` in `app/src/server/auth.ts`:

1. If `REQUIRE_AUTH` is not true, return caller `subject=local`, `environmentId=ENVIRONMENT_ID`, `products={"*"}`.
2. If the header is missing or does not start with `bearer ` (case-insensitive), throw 401 `missing bearer token`.
3. Decode the JWT payload as base64url JSON. A missing or invalid payload is 401 `malformed bearer token`. The signature is not verified.
4. If `ISSUER_URL` is set and `claims.iss` is not equal to that issuer, throw 401 `issuer mismatch`.
5. Read environment from `environment` or `red-rover:environment`. If that value is non-empty and not equal to `ENVIRONMENT_ID`, throw 403 `environment mismatch`.
6. Read products from `products` or `product_scope`. A string is split on commas.
7. Return the caller. An empty product set does not grant any product. Missing `sub` becomes `unknown`.

`authorizeProduct` allows `*` or the requested product id. Otherwise it throws 403 `product scope does not include the requested product`.

## Where auth runs

`GET /v1/status` does not authenticate. Every other `/v1` route authenticates except the early write refusals on `PUT /v1/documents` and `PUT /v1/ontology`. Product routes call `authorizeProduct`. Foundation document reads and `GET /v1/products` authenticate without filtering the product list by caller scope.

Health, `/api/session`, `/api/docs`, and the UI do not authenticate.

## Gateway forwarding

Graph client calls forward the incoming `Authorization` header when it is present. Projection requests do not.

## Cluster and UI

Cluster Deployment sets `REQUIRE_AUTH=true` and does not set `ISSUER_URL`. With an empty issuer, any well-formed JWT payload is accepted after the environment check.

The validator `api.ts` client sends `content-type: application/json` and no `Authorization` header. With auth required, UI calls that hit authenticated routes receive 401. `GET /v1/status` still succeeds, so the status bar can load while library calls fail.

## Self-check tokens

The check builds unsigned tokens `h.<payload>.s` and asserts product-a scope rejects product-b. The HTTP self-check requests do not send Authorization, so they run with `REQUIRE_AUTH` unset.
