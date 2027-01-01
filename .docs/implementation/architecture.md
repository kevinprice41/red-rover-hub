# Architecture

One Node process serves the `/v1` API, health routes, documentation routes, and the built validator UI.

| Surface | Role |
| --- | --- |
| `/healthz`, `/readyz` | Process health. Ready is `lake.ping()` |
| `/v1` | Product document service |
| `/api/session` | `/v1/status` plus a live gateway ready probe that overwrites `gateway` |
| `/api/docs` | Documentation index and file reads from `.docs` |
| `/*` | Static files from `app/dist/web`, then `index.html` |

`HUB_NO_LISTEN=1` loads the app without binding the port. The self-check uses that flag.

```mermaid
flowchart TB
  subgraph process [document-hub]
    HTTP["Hono app"]
    Svc["/v1 service"]
    Weave["loadDocuments + buildWeave"]
    Lake["Filesystem or S3 lake"]
    Graph["graph client"]
    Auth["JWKS verify + RBAC access"]
  end

  UI["Validator UI"] --> HTTP
  HTTP --> Svc
  Svc --> Auth
  Auth --> JWKS["ISSUER_URL / JWKS_URL"]
  Auth --> RBAC["RBAC_URL"]
  Svc --> Lake
  Svc --> Weave
  Weave --> Lake
  Svc --> Graph
  Graph --> GW["GATEWAY_URL"]
  Svc --> Proj["PROJECTOR_URL"]
```

## In-process wiring

`index.ts` starts telemetry, loads settings, opens the lake, mounts `/v1` from `createService(settings, lake)`, and serves static UI files. When `REQUIRE_AUTH=true`, `/v1` authenticates with JWKS and loads caller grants from RBAC before document reads and writes.

Each `/v1` product read that needs a weave calls `loadDocuments(lake)` and `buildWeave(documents, productId)`. Product list, library, stage, graph, search, coverage, validation, updates, and generation then drop documents the caller cannot `read`. The weave is rebuilt on every request. There is no in-memory document cache.

Graph reads call the gateway when `GATEWAY_URL` is set. A failed or missing gateway falls back to the draft weave and may include `gatewayError`.

## Lake selection

`usesS3` is true when either bucket env is non-empty. Product keys go to the product bucket. Every other key, including foundation, clients, industries, and projections, goes to the foundation bucket. If only one bucket is set, the other falls back to that name.

## Document load

`loadDocuments` lists `documentation/foundation/` and `documentation/products/`. It skips keys that `parseKey` rejects. Product parse extras come from the composed product ontology. A failed ontology load uses empty extras.

For each product document whose envelope has `designSystem`, the loader reads `documentation/clients/{clientId}/design-system/{designSystem}.md` and injects it under `documentation/products/{productId}/design-system/{designSystem}.md`.

Client and industry ontology files are read by `ontology.ts` through `lake.get`. They are not hub documents.

## Writes

The service writes product documents and product ontology objects. It does not write graph edges. A link write edits Markdown through `applyLink`. The projector rebuilds the generation.

Write refusals on `PUT /v1/documents`:

| Key | Result |
| --- | --- |
| `documentation/projections/` | 403 Projection objects are written by the projector |
| Foundation ontology prefix | 403 Foundation ontology is immutable |
| Non-product hub document | 403 Only product documents may be written |
| Virtual product design-system path | 403 Edit the client-owned design system |

`PUT /v1/documents` authenticates and authorizes the product before those four checks. An unauthenticated caller with `REQUIRE_AUTH=true` receives 401. After parse, the route requires `write` on the document labels.

## Design-system alias

`GET /v1/documents` for a virtual design-system key loads `product.md`, requires `designSystem` to match the local id, and reads the client source key. A mismatched pin returns 404. Another product that does not pin that system returns 404.

## Ownership

| Repository | Owns |
| --- | --- |
| `red-rover-hub` | Document service, validator UI, seed lake, executable registry, image, Kubernetes manifests |
| `red-rover-graph` | Projector, runtime, gateway |
| `red-rover-gitops` | Cluster desired state. `platform/instances/hub.yaml` installs Deployment `document-hub` and Service port 4177 |
| `red-rover-platform` | Document buckets, change queue, Pod Identity, ECR |

## Cluster shape in this repository

Deployment `document-hub` in namespace `foundations`, one replica, Service port 8080 to container 4177, internal ALB Ingress, ServiceAccount `document-hub`. Image `red-rover/document-hub:pin-at-release` until promotion pins a digest.
