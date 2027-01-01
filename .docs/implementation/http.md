# HTTP

Error mapping in `createService`:

| Status on the error | Response |
| --- | --- |
| 401, 403, 400 | `{ error: message }` with that status |
| anything else | 500 `{ error: message or "service error" }` |

Handlers also return 400, 403, and 404 JSON directly. A thrown 503 from RBAC resolve is mapped to 500.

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
| GET | `/v1/status` | none | Service `product-document-service`, environment, lake kind, gateway ready, projector configured, product ids. The product list is unfiltered |
| GET | `/v1/access/me` | caller | Caller `sub`, sorted `actions`, `grants`, `denies` |
| GET | `/v1/products` | caller | Product ids with pin and current pointer. A product is kept only when the caller can read at least one of its documents |
| GET | `/v1/products/:id` | product scope | Pin, pointer, collections, foundation list, stages. Documents and foundation rows are filtered to readable labels |
| GET | `/v1/products/:id/stages` | product scope | Stage contracts |
| GET | `/v1/products/:id/stages/:stage` | product scope | Unknown stage 400. Readable documents whose collection is in the stage reads or whose envelope `stage` matches |
| GET | `/v1/documents` | product scope or caller, then `read` on labels | Query `key`, optional `versionId`, optional `productId`. Denied labels are 403 |
| PUT | `/v1/documents` | authenticate first, then write eligibility, then `write` on labels | Write product Markdown or apply a link |
| GET | `/v1/ontology` | caller, `read` on `rr:foundation` | Foundation ontology. Query `release`, default `2026.12` |
| GET | `/v1/products/:id/ontology` | product scope, `read` on `rr:product:<id>` | Product ontology payload. Release is the product pin or `2026.12` |
| PUT | `/v1/ontology` | foundation refusal, then product scope, then `write` on `rr:product:<id>` | Product object or extension write |
| GET | `/v1/products/:id/graph` | product scope | Product graph from the readable weave |
| GET | `/v1/products/:id/graph/documents/:hubId` | product scope | Document graph read. Readable weave document also authorizes `read`. 404 if missing |
| GET | `/v1/products/:id/graph/structure/:hubId` | product scope | Tables. 404 if missing or not readable. Readable document authorizes `read` |
| GET | `/v1/products/:id/graph/neighborhood/:hubId` | product scope | Neighborhood from the readable weave. Missing id still returns 200 with draft edges |
| GET | `/v1/products/:id/graph/traverse/:hubId` | product scope | Query `predicate` required. Readable weave |
| GET | `/v1/products/:id/graph/foundation/:hubId` | product scope | Query `predicate` required. Readable weave |
| GET | `/v1/products/:id/graph/symbols/:hubId` | product scope | Symbol. 404 if missing |
| GET | `/v1/products/:id/graph/context/:hubId` | product scope | Context. 404 if missing |
| GET | `/v1/products/:id/coverage` | product scope | Coverage from the readable weave on draft fallback |
| GET | `/v1/products/:id/validation` | product scope | Validation from the readable weave on draft fallback |
| GET | `/v1/products/:id/search` | product scope | Query `q`, optional `stage`, `collection`. Hits whose id is not in the readable weave are dropped |
| GET | `/v1/products/:id/updates` | product scope | Coverage, validation, and update items from the readable weave |
| POST | `/v1/products/:id/project` | product scope | Request projection |
| GET | `/v1/products/:id/generation` | product scope | Pointer, optional `generation` manifest ontology, weave counts from the readable weave |

There is no `/v1/edges` route. The self-check asserts POST `/v1/edges` returns 404.

Hub ids in path params are `decodeURIComponent`d.

When `REQUIRE_AUTH` is unset, every authenticated route runs as the local caller with grant `rr` and actions `read`, `query`, `write`, `run`, `admin`.

## Document read

`GET /v1/documents?key=` rejects a key that `parseKey` does not accept with 400. Product keys authorize that product. Foundation keys authenticate. After parse, the route authorizes `read` on `parsed.labels`. A caller who cannot cover those labels receives 403.

A virtual design-system key loads `product.md`, requires `designSystem` to match the local id, and reads the client source key. A mismatched pin returns 404 `Unknown design-system pin`. The parse still uses the virtual product key, so the returned address is the product path.

Without `versionId`, a product read looks up the cited version from the current projection manifest sources. The lookup key is the source key, which for a design-system alias is the client file. The response includes `cited: true` when that lookup succeeded.

Parse extras come from the composed product ontology for product keys. The response includes `writable` true only for product documents whose collection is not `design-system`. If `productId` is set, or the key is a product key, `graph` is `readDocument` against the unfiltered product weave.

## Document write

Body: `key`, optional `raw`, optional `predicate` and `target`, optional `stage`.

The route authenticates first. Product keys also authorize that product. Projection, foundation ontology, non-product, and design-system refusals then run. An unauthenticated caller with `REQUIRE_AUTH=true` receives 401 on those keys.

If `raw` is omitted, the current lake body is loaded. If `predicate` and `target` are set, `applyLink` edits that body. Parse must succeed. The route then authorizes `write` on the parsed labels. Optional `stage` must be a known stage and the collection must be in that stage's writes.

The put does not pass an expected etag. Concurrent writers last-write-wins.

Success returns `key`, `versionId`, parsed `document`, and `projection`.

## Ontology write

Foundation keys and any `documentation/foundation/` key are 403 before authentication. Missing `productId` is 400. After that the route authenticates, authorizes the product, and requires `write` on `rr:product:<id>`. `object` or `objects` writes product objects. Otherwise `raw` is parsed as an extension and written with replace. Failures return 400 with the error message.

## Search filter

The route builds a readable weave, then runs graph or draft search. Optional `stage` and `collection` keep hits whose weave document matches. Unknown stage is 400. A hit whose id is not in the readable weave is dropped. If the gateway result has no `hits` array, the filter falls back to `searchWeave` on that readable weave.

## Updates

The route loads coverage and validation from the readable weave, then plans updates from `validation.manifestFindings` or, if that field is missing, `weave.findings`. The response is `{ source, coverage, validation, items }`.

## Generation counts

`documentCount` counts readable weave documents whose scope equals the product id. `edgeCount` and `findingCount` come from the readable product weave, including pin-scoped foundation edges and findings that survived the filter. Counts come from the draft weave, not from the projection manifest.

## Cluster Service

Service `document-hub` listens on 8080 and targets container port `http` 4177.
