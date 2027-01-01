# Config

`loadSettings()` in `app/src/server/config.ts` reads process environment. There is no `.env` loader in the server. `app/.env.example` documents local values.

| Setting | Env | Default | Read by |
| --- | --- | --- | --- |
| `port` | `PORT` | `4177` | `serve()` |
| `lakeRoot` | `LAKE_ROOT` | `<repo>/corpus` | Filesystem lake and hydration |
| `foundationBucket` | `FOUNDATION_BUCKET` | empty | S3 lake and `usesS3` |
| `productBucket` | `PRODUCT_BUCKET` | empty | S3 lake and `usesS3` |
| `gatewayUrl` | `GATEWAY_URL` | empty | Graph client. Trailing slash stripped |
| `projectorUrl` | `PROJECTOR_URL` | empty | Projection request. Trailing slash stripped |
| `environmentId` | `ENVIRONMENT_ID` | `local` | Status and auth environment check |
| `issuerUrl` | `ISSUER_URL` | empty | JWT `iss`. Trailing slash stripped. Required when `REQUIRE_AUTH=true` |
| `jwksUrl` | `JWKS_URL` | empty | JWKS fetch. Trailing slash stripped. Empty uses `{ISSUER_URL}/protocol/openid-connect/certs` |
| `audience` | `TOKEN_AUDIENCE` | `document-hub` | JWT `aud` |
| `rbacUrl` | `RBAC_URL` | `http://rbac.foundations.svc:8080` | Access resolve. Trailing slash stripped |
| `requireAuth` | `REQUIRE_AUTH` | false unless exactly `true` | Authenticate |
| `docsRoot` | none | `<repo>/.docs` | `/api/docs/*` |
| `webRoot` | none | `app/dist/web` | Static UI |

## Other process env

| Env | Read by |
| --- | --- |
| `AWS_ENDPOINT_URL` or `S3_ENDPOINT_URL` | S3 client. Path-style when set |
| `AWS_DEFAULT_REGION` or `AWS_REGION` | S3 client region when a custom endpoint is set. Default `us-east-1` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Telemetry start |
| `OTEL_SERVICE_NAME` | Trace resource. Default `document-hub` |
| `HUB_NO_LISTEN` | Skip `serve()` when `1` |
| `HARNESS_WORKER_URL` | Hydration catalog receipt. GET `/catalog-receipt` |
| `GRAPH_ROOT` | `scripts/local-graph.py`. Default sibling `red-rover-graph` |
| `GATEWAY_PORT` | Local graph runner gateway port. Default 8080 |
| `PROJECTOR_PORT` | Local graph runner projector port. Default 8082 |
| `LISTEN_HOST` | Local graph runner bind. Default `127.0.0.1` |

## Local example

`app/.env.example`:

- `PORT=4177`
- `LAKE_ROOT=../corpus`
- optional `GATEWAY_URL=http://127.0.0.1:8080`
- optional `PROJECTOR_URL=http://127.0.0.1:8082`
- `ENVIRONMENT_ID=local`
- `REQUIRE_AUTH=false`

The example file does not set `ISSUER_URL`, `JWKS_URL`, `TOKEN_AUDIENCE`, or `RBAC_URL`. With `REQUIRE_AUTH=false`, authenticate skips JWKS and RBAC and returns the fully allowed local caller.

## Cluster Deployment

`deploy/kustomize/base/deployment.yaml` sets:

| Env | Value |
| --- | --- |
| `PORT` | `4177` |
| `FOUNDATION_BUCKET` | ConfigMap `document-hub` key `foundationBucket` |
| `PRODUCT_BUCKET` | ConfigMap key `productBucket` |
| `GATEWAY_URL` | `http://semantic-gateway.foundations.svc:8080` |
| `PROJECTOR_URL` | `http://projector.foundations.svc:8080` |
| `ENVIRONMENT_ID` | ConfigMap key `environmentId` |
| `REQUIRE_AUTH` | `true` |
| `ISSUER_URL` | ConfigMap key `issuerUrl` |
| `JWKS_URL` | ConfigMap key `jwksUrl` |
| `TOKEN_AUDIENCE` | `document-hub` |
| `RBAC_URL` | ConfigMap key `rbacUrl` |

The Deployment does not set `LAKE_ROOT` or OTLP env. With buckets set, the process uses S3 and ignores the image copy of `corpus/` except as a fallback if buckets were empty.

Base ConfigMap: `environmentId: local`, both buckets `REPLACE_WITH_FOUNDATION_DOCS_BUCKET` and `REPLACE_WITH_PRODUCT_DOCS_BUCKET`, `issuerUrl: https://auth.REPLACE_WITH_ENVIRONMENT_DOMAIN/realms/red-rover`, `jwksUrl: http://keycloak.identity.svc:8080/realms/red-rover/protocol/openid-connect/certs`, `rbacUrl: http://rbac.foundations.svc:8080`.

Overlay `acme-primary` ConfigMap: `environmentId: acme-primary`. Bucket, issuer, JWKS, and RBAC values stay the base placeholders and in-cluster URLs.

## Image defaults

Dockerfile sets `PORT=4177` and `LAKE_ROOT=/app/corpus`.
