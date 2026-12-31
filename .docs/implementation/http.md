# HTTP

Error mapping in `createService`:

| Status on the error | Response |
| --- | --- |
| 401, 403, 400 | `{ error: message }` with that status |
| anything else | 500 `{ error: message or "service error" }` |

Handlers also return 400, 403, and 404 JSON directly.

## Process routes

| Method | Path | Auth | Behavior |
| --- | --- | --- | --- |
| GET | `/healthz` | none | `{ status: "ok", process: "document-hub" }` |
| GET | `/readyz` | none | 200 `ready` or 503 `not-ready` from `lake.ping()` |
| GET | `/api/session` | none | `/v1/status` body, then `gateway` replaced by `gatewayReady` |
| GET | `/api/docs` | none | `{ pages: [...] }` |
| GET | `/api/docs/*` | none | File from `.docs`. `..` is 400. Missing file is 404. SVG is `image/svg+xml`. Other files are `text/plain` |
| GET | `/*` | none | Static UI, then `index.html`. Missing build returns 503 text |

`/api/session` and `/v1/status` both report `gateway` from `gatewayReady`. `/api/session` overwrites the status field with the same probe.

## `/v1` routes

| Method | Path | Auth | Behavior |
| --- | --- | --- | --- |
| GET | `/v1/status` | none | Service `product-document-service`, environment, lake kind, gateway ready, projector configured, product ids |
| GET | `/v1/products` | caller | Product ids with pin and current pointer. The list is not filtered by caller product scope |
| GET | `/v1/products/:id` | product scope | Pin, pointer, collections, foundation list, stages |
| GET | `/v1/products/:id/stages` | product scope | Stage contracts |
| GET | `/v1/products/:id/stages/:stage` | product scope | Unknown stage 400. Documents whose collection is in the stage reads or whose envelope `stage` matches |
| GET | `/v1/documents` | product scope or caller | Query `key`, optional `versionId`, optional `productId` |
| PUT | `/v1/documents` | product scope after write-eligibility checks | Write product Markdown or apply a link |
| GET | `/v1/ontology` | caller | Foundation ontology. Query `release`, default `2026.12` |
| GET | `/v1/products/:id/ontology` | product scope | Product ontology payload. Release is the product pin or `2026.12` |
| PUT | `/v1/ontology` | product scope after foundation refusal | Product object or extension write |
| GET | `/v1/products/:id/graph` | product scope | Product graph |
| GET | `/v1/products/:id/graph/documents/:hubId` | product scope | Document graph read. 404 if missing |
| GET | `/v1/products/:id/graph/structure/:hubId` | product scope | Tables. 404 if missing |
| GET | `/v1/products/:id/graph/neighborhood/:hubId` | product scope | Neighborhood. Missing id still returns 200 with draft edges |
| GET | `/v1/products/:id/graph/traverse/:hubId` | product scope | Query `predicate` required |
| GET | `/v1/products/:id/graph/foundation/:hubId` | product scope | Query `predicate` required |
| GET | `/v1/products/:id/graph/symbols/:hubId` | product scope | Symbol. 404 if missing |
| GET | `/v1/products/:id/graph/context/:hubId` | product scope | Context. 404 if missing |
| GET | `/v1/products/:id/coverage` | product scope | Coverage |
| GET | `/v1/products/:id/validation` | product scope | Validation |
| GET | `/v1/products/:id/search` | product scope | Query `q`, optional `stage`, `collection` |
| GET | `/v1/products/:id/updates` | product scope | Coverage, validation, and update items |
| POST | `/v1/products/:id/project` | product scope | Request projection |
| GET | `/v1/products/:id/generation` | product scope | Pointer, optional `generation` manifest ontology, weave counts |

There is no `/v1/edges` route. The self-check asserts POST `/v1/edges` returns 404.

Hub ids in path params are `decodeURIComponent`d.

## Document read

`GET /v1/documents?key=` rejects a key that `parseKey` does not accept with 400. Product keys authorize that product. Foundation keys only authenticate.

A virtual design-system key loads `product.md`, requires `designSystem` to match the local id, and reads the client source key. A mismatched pin returns 404 `Unknown design-system pin`. The parse still uses the virtual product key, so the returned address is the product path.

Without `versionId`, a product read looks up the cited version from the current projection manifest sources. The lookup key is the source key, which for a design-system alias is the client file. The response includes `cited: true` when that lookup succeeded.

Parse extras come from the composed product ontology for product keys. The response includes `writable` true only for product documents whose collection is not `design-system`. If `productId` is set, or the key is a product key, `graph` is `readDocument`.

## Document write

Body: `key`, optional `raw`, optional `predicate` and `target`, optional `stage`.

Projection, foundation ontology, non-product, and design-system refusals run before authentication.

If `raw` is omitted, the current lake body is loaded. If `predicate` and `target` are set, `applyLink` edits that body. Parse must succeed. Optional `stage` must be a known stage and the collection must be in that stage's writes.

The put does not pass an expected etag. Concurrent writers last-write-wins.

Success returns `key`, `versionId`, parsed `document`, and `projection`.

## Ontology write

Foundation keys and any `documentation/foundation/` key are 403 before authentication. Missing `productId` is 400. `object` or `objects` writes product objects. Otherwise `raw` is parsed as an extension and written with replace. Failures return 400 with the error message.

## Search filter

After the graph or draft search, optional `stage` and `collection` keep hits whose weave document matches. Unknown stage is 400. A hit whose id is not in the weave is dropped. If the gateway result has no `hits` array, the filter falls back to `searchWeave`.

## Updates

The route loads coverage and validation, then plans updates from `validation.manifestFindings` or, if that field is missing, `weave.findings`. The response is `{ source, coverage, validation, items }`.

## Generation counts

`documentCount` counts weave documents whose scope equals the product id. `edgeCount` and `findingCount` come from the full product weave, including pin-scoped foundation edges and findings. Counts come from the draft weave, not from the projection manifest.

## Cluster Service

Service `document-hub` listens on 8080 and targets container port `http` 4177.
