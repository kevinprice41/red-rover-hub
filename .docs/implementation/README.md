# Document hub implementation

Current state of `red-rover-hub`, taken from application source, the seed corpus, deploy manifests, workflows, and scripts in this working tree. Prior design documents were not used as the source of truth.

The hub is the product document service. Documents on the lake are the authority. The service reads and writes those documents. Graph reads go to the semantic gateway when `GATEWAY_URL` is set, and fall back to an in-process weave when the gateway is unavailable. The browser UI validates that service.

Cluster GitOps lives in `red-rover-gitops`. The projector, semantic runtime, and semantic gateway live in `red-rover-graph`. This repository owns the document contract, the product document service, the validator UI, the seed lake, the executable registry catalog, and the Kubernetes manifests for `document-hub`.

## Pages

| Page | Contents |
| --- | --- |
| [architecture.md](architecture.md) | Process roles, lake, weave, gateway fallback, and what the service writes |
| [layout.md](layout.md) | Every root in the repository and what each file does |
| [config.md](config.md) | Every setting, default, and whether the run path reads it |
| [http.md](http.md) | Every HTTP route, status code, and auth requirement |
| [auth.md](auth.md) | JWKS verify, RBAC access, document labels, and product scope |
| [lake.md](lake.md) | Filesystem and S3 lakes, keys, versions, and snapshots |
| [identity.md](identity.md) | Path grammar, hub ids, and write eligibility |
| [documents.md](documents.md) | Frontmatter, tables, edges, labels, parse findings, and link writes |
| [weave.md](weave.md) | Document load, pin scope, foundation rewrite, coverage, and draft search |
| [ontology.md](ontology.md) | Foundation read, product object versions, and scope merge |
| [graph.md](graph.md) | Gateway tools, draft fallback, and projection requests |
| [updates.md](updates.md) | Coverage and finding items turned into document edits |
| [hydration.md](hydration.md) | Checkout sync of registry pages and ontology reference Markdown |
| [ui.md](ui.md) | Validator routes, API client, and graph drawing |
| [stages.md](stages.md) | Discovery, design, and architecture contracts |
| [corpus.md](corpus.md) | Seed lake, products, clients, industries, and local projections |
| [registry.md](registry.md) | Executable catalog layout and the one page mapping |
| [data.md](data.md) | Document, pin, weave, ontology, and update record shapes |
| [flows.md](flows.md) | Read, write, ontology, hydration, graph, and promotion flows |
| [local.md](local.md) | Source process, hydrate, local graph runner, and checks |
| [deploy.md](deploy.md) | Image, Kubernetes profile, CI, EKS promotion, and catalog dispatch |
| [observability.md](observability.md) | Health, readiness, and OTLP traces |
| [tests.md](tests.md) | What `npm run check` covers and the current check results |

## Logical breakdown

| Path | What it is |
| --- | --- |
| `app/src/server/` | Hono service, lake, parse, labels, weave, ontology, graph client, hydration, auth |
| `app/src/web/` | Validator UI |
| `app/src/shared/` | Predicates, collections, stage contracts, record types |
| `corpus/` | Seed lake and executable registry. Default `LAKE_ROOT` |
| `deploy/` | Image and Kubernetes manifests for namespace `foundations` |
| `.github/workflows/` | CI, EKS promotion, catalog dispatch to the harness |
| `scripts/` | Manifest parse, GitOps pin, local graph runner |

`openLake()` returns the S3 lake when `FOUNDATION_BUCKET` or `PRODUCT_BUCKET` is set, otherwise the filesystem lake on `LAKE_ROOT`. Default listen port is `4177`. Health reports process `document-hub`. Status reports service `product-document-service`.

## How it works

A hub document is Markdown with YAML frontmatter. The path supplies the address. The hub id is `doc:{corpus}:{scope}:{localId}`. Product writes are allowed. Foundation writes, projection writes, foundation ontology writes, and design-system writes on the virtual product path are refused. After a product write, the service requests projection when `PROJECTOR_URL` is set.

```mermaid
flowchart LR
  UI["Validator UI"]
  Svc["Document service /v1"]
  Lake["Filesystem or S3 lake"]
  GW["Semantic gateway"]
  Proj["Projector"]
  KC["Keycloak JWKS"]
  RBAC["RBAC"]

  UI --> Svc
  Svc --> KC
  Svc --> RBAC
  Svc --> Lake
  Svc --> GW
  Svc --> Proj
```

A read loads lake bytes, parses the document, authorizes `read` on the resolved labels, and may return the version cited by the current product projection. If `productId` is set, the service prefers gateway `get_document` and falls back to the draft weave. List, search, weave, graph, and coverage routes drop documents the caller cannot read.

Design-system reads for a product resolve through `product.md` to `documentation/clients/{clientId}/design-system/`. The product path is virtual. `PUT` of that path is refused.

`loadDocuments` lists `documentation/foundation/` and `documentation/products/` only. Client and industry Markdown under `documentation/clients/` and `documentation/industries/` is not loaded as a hub document except the design-system alias.

## Data and dependencies

| Store | Current behavior |
| --- | --- |
| Documents | Filesystem lake at `LAKE_ROOT` (default `corpus/`), or S3 when a bucket env is set |
| Graph reads | Gateway `POST /v1/tools/{tool}` when `GATEWAY_URL` is set; otherwise draft weave |
| Projection | `POST {PROJECTOR_URL}/project?productId=` after writes and on `POST /v1/products/:id/project` |
| Ontology | Lake files under foundation, product, client, and industry ontology prefixes |
| Executable catalog | `corpus/registry/**/*.json` plus Python script sources |
| Auth | `/v1` except `/v1/status`. When `REQUIRE_AUTH=true`, the hub verifies an RS256 JWT against JWKS and loads grants from `GET {RBAC_URL}/v1/subjects/{sub}/access`. When auth is off, the local caller is fully allowed |

## Checks

Current working tree:

- `npm run typecheck` passes
- `npm run check` passes: 142 documents, 315 product-a weave edges, product-b unmet requirements empty, 1 update item
- `npm run build` passes
- `python3 scripts/check-manifests.py` parses 6 base manifests

## Current limits

- `GET /v1/status`, `/healthz`, `/readyz`, `/api/session`, and `/api/docs` do not authenticate. Status still lists every product id.
- The validator UI sends `Authorization` only when `sessionStorage` key `rr.token` is set. The UI does not write that key.
- `PUT /v1/ontology` refuses a foundation key before it authenticates.
- Thrown RBAC 503 errors are mapped to HTTP 500.
- Gateway success on coverage, search, and some graph reads returns the gateway payload. Draft fallback uses the readable weave. `GET /v1/documents` graph lookup uses the unfiltered product weave.
- Promote writes a ConfigMap without `issuerUrl`, `jwksUrl`, or `rbacUrl`, while the copied Deployment still reads those keys.
- Hydration refuses S3 and is a checkout-only authoring path.
- `corpus/documentation/projections/` is gitignored. The local checkout currently has foundation `2026.12`, platform `env-184`, `store-pickup`, and `intake-recovery` projections at generation 4. It has no `product-a` or `product-b` pointers, so cited-generation reads for the seed products stay inactive until a projector writes them.
- `npm run check` writes product-a ontology object `RecordOwner`. The seed currently stores version 2 with `note: self-check`.
- Deploy ConfigMaps still use `REPLACE_WITH_*` bucket placeholders and `REPLACE_WITH_ENVIRONMENT_DOMAIN` in `issuerUrl`.
- Hub Service port in this repository is `8080` targeting container `4177`. GitOps `platform/instances/hub.yaml` publishes Service `document-hub` on port 4177. GitOps harness sets `DOCUMENT_HUB_URL` to `http://document-hub.foundations.svc:4177`.
- Promote writes `environments/<client>-<environment>/products/document-hub`. The review GitOps products kustomization currently has `resources: []`.
- `requestProjection` does not forward the caller Authorization header and does not catch a thrown fetch.
- There is no `/metrics` route.
- Hub parse never emits `code.digest`, so draft `digestMismatches` stay empty unless a finding already carries that code.
