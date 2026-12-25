# Product document service

The application interface on the document hub is the product document service. Agents, product MCP servers, and other cluster callers use it to read the lake, write product documents, read graph-aligned knowledge, and turn coverage gaps into document edits. The browser UI in this repository is a validator of that service. It is not the contract other processes depend on.

![Service data path](visuals/workbench.svg)

## 1. Callers

| Caller | Uses the service for |
| --- | --- |
| Agent worker | Read a cited document, walk the generation, apply an update plan |
| Product MCP server | The same reads and writes, scoped to one product |
| Domain service | A document or finding when a workflow needs design context |
| Validator UI | Exercise the same `/v1` routes a system caller uses |

The service runs in namespace `apps`. It reads both document prefixes, writes `documentation/products/{productId}/`, and calls the semantic gateway. It does not write a graph edge.

## 2. Contract

The official routes are under `/v1`. Every graph response carries `source: gateway` or `source: draft`. A draft weave is computed from the files currently on the lake. It is not a published generation.

| Method | Path | Does |
| --- | --- | --- |
| `GET` | `/healthz` | Live |
| `GET` | `/readyz` | Lake reachable |
| `GET` | `/v1/status` | Environment, lake mode, gateway reachability, current products |
| `GET` | `/v1/products` | Product ids, pins, and generation pointers |
| `GET` | `/v1/products/:id` | Collections, foundation documents, pin, pointer, and stages |
| `GET` | `/v1/products/:id/stages` | The opinionated stage contracts |
| `GET` | `/v1/products/:id/stages/:stage` | Documents the stage may read, including foundation hops |
| `GET` | `/v1/documents?key=` | Parsed document. When a generation is published, the cited version |
| `PUT` | `/v1/documents` | Write a product document. Foundation and projection keys are rejected. Optional `stage` limits the write to that stage's collections |
| `GET` | `/v1/ontology` | Foundation ontology files, objects, and pins for a factory release |
| `GET` | `/v1/products/:id/ontology` | Product object pins, object bodies, composed extension, and foundation payload |
| `PUT` | `/v1/ontology` | Write a product ontology object, a set of objects, or a composed extension bundle. Foundation writes are rejected |
| `GET` | `/v1/products/:id/graph/documents/:hubId` | Gateway `get_document` |
| `GET` | `/v1/products/:id/graph/structure/:hubId` | Gateway `get_structure` |
| `GET` | `/v1/products/:id/graph/neighborhood/:hubId` | Gateway `get_neighborhood` with the factory vocabulary |
| `GET` | `/v1/products/:id/graph/traverse/:hubId?predicate=` | Gateway `traverse` |
| `GET` | `/v1/products/:id/graph/foundation/:hubId?predicate=` | Gateway `continue_in_foundation` |
| `GET` | `/v1/products/:id/graph/symbols/:hubId` | Gateway `get_symbol` |
| `GET` | `/v1/products/:id/graph/context/:hubId` | Gateway `get_context` |
| `GET` | `/v1/products/:id/coverage` | Gateway `coverage` |
| `GET` | `/v1/products/:id/validation` | Gateway `get_validation` |
| `GET` | `/v1/products/:id/search?q=` | Gateway `search`. Optional `stage` and `collection` limit the hits |
| `GET` | `/v1/products/:id/updates` | Update plan from coverage, validation, and the lake |
| `POST` | `/v1/products/:id/project` | Ask the projector to project |
| `GET` | `/v1/products/:id/generation` | `current.json`, generation counts, and the ontology object pins recorded on that generation |

`GET /api/docs/*` serves the design documentation to the validator. System callers do not need it.

## 3. Configuration

| Variable | Role |
| --- | --- |
| `LAKE_ROOT` | Filesystem lake. Default `corpus` |
| `FOUNDATION_BUCKET` / `PRODUCT_BUCKET` | When set, the lake is S3 |
| `GATEWAY_URL` | Semantic gateway. Default `http://semantic-gateway.knowledge.svc:8080` in cluster, empty locally until set |
| `PROJECTOR_URL` | Projector base URL for `/project` |
| `ENVIRONMENT_ID` | Environment claim the service checks |
| `ISSUER_URL` | Token issuer. Empty skips issuer comparison |
| `REQUIRE_AUTH` | When true, `/v1` expects a bearer token |
| `PORT` | Listen port. Default `4177` |

Local mode uses the seed corpus. When `GATEWAY_URL` is unset, graph routes return the draft weave. Cluster mode uses S3, the gateway, and the projector.

## 4. Authorization

The service checks the same product scope the gateway checks. A token with no product scope may read foundation documents and may not write a product. Foundation writes are rejected even for a product-scoped caller. Tokens stay off logs.

In local mode `REQUIRE_AUTH` is false and the caller may read and write the seed products.

## 5. Write path

```mermaid
sequenceDiagram
  participant Caller
  participant Service
  participant Lake
  participant Projector
  participant Gateway
  Caller->>Service: PUT FLOW-01 with specifies REQ-01
  Service->>Service: Reject foundation keys, projection keys, and foreign prefixes
  Service->>Lake: Put new object version
  Service->>Projector: POST /project?productId={id}
  Projector->>Lake: Read documents, write generation, move pointer
  Caller->>Service: GET coverage
  Service->>Gateway: coverage
  Gateway-->>Service: REQ-01 no longer unmet
```

A write stores Markdown. It can add a predicate target to the envelope and to the matching link section so the two sites agree. It does not POST an edge to the gateway.

## 6. Cluster placement

Namespace `apps`. Restricted Pod Security. Service account `document-hub`. Pod Identity `RedRoverDocumentHub-<client>-<environment>` may read both document prefixes, write the product prefix, and read `documentation/projections/`. It may not write foundation objects or projection objects.

The service calls `http://semantic-gateway.knowledge.svc:8080` and `http://projector.knowledge.svc:8080`. Cluster callers use the ClusterIP service. The validator UI may use the internal ingress `hub.internal.<environmentDomain>`.

## 7. What the service refuses

| Request | Response |
| --- | --- |
| Write a foundation key | Rejected |
| Write `documentation/projections/` | Rejected |
| Write another product's prefix | Rejected |
| Assert a graph edge | No such API |
| Neighborhood without the vocabulary | The service always sends the vocabulary |
| Markdown for a version the generation did not cite, when a generation is published | The document route returns the cited version |

## 8. Validator

The browser UI calls the same `/v1` routes. It exists so a person can confirm library reads, cited versions, gateway walks, coverage, and the update loop. A green screen is not a substitute for the service contract. `npm run check` exercises `/v1` directly.
