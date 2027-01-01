# Graph

`graph.ts` is the hub's graph client. When `GATEWAY_URL` is set, it POSTs `{GATEWAY_URL}/v1/tools/{tool}` with JSON args and forwards `Authorization` when present. A non-OK response uses `body.detail` when that field is a string, otherwise `"<status> <tool>"`. A thrown fetch becomes `{ ok: false, error }`. Missing `GATEWAY_URL` returns null and the caller uses the draft weave. Product graph, search, coverage, validation, and updates routes pass a weave already filtered to documents the caller can `read`. Draft fallback therefore stays inside that set. A successful gateway payload is returned as received.

`gatewayReady` GETs `{GATEWAY_URL}/readyz` and is false when the URL is empty or the request fails.

## Tools

| Hub call | Gateway tool | Args | Draft fallback |
| --- | --- | --- | --- |
| `readDocument` | `get_document` | `productId`, `id`, `includeBody: true` | Weave document record and raw body |
| `readNeighborhood` | `get_neighborhood` | `productId`, `id`, `hops: 2`, `predicates: TRACE_PREDICATES` | Weave neighborhood, hops 2, trace predicates |
| `readProductGraph` | `get_neighborhood` once per product document | `hops: 1`, trace predicates | Draft product graph |
| `readCoverage` | `coverage` | `productId` | `coverageOf` |
| `readValidation` | `get_validation` | `productId` | `manifestFindings` from weave, empty `findings`, `validation: null`, `derived: pending` |
| `readSearch` | `search` | `productId`, `query` | `searchWeave` |
| `readFoundationHop` | `continue_in_foundation` | `productId`, `id`, `predicate` | Weave edges from the start id with that predicate |
| `readStructure` | `get_structure` | `productId`, `id` | Weave tables |
| `readTraverse` | `traverse` | `productId`, `id`, `predicate`, `transitive` true only for `dependsOn` | Neighborhood hops 8 for `dependsOn`, otherwise 1 |
| `readSymbol` | `get_symbol` | `productId`, `id` | Document record, `implements` edges, revision |
| `readContext` | `get_context` | `productId`, `id`, `includeBody: false` | JSON-LD-like context from one-hop outgoing trace edges |

Draft results include `source: "draft"`. A failed gateway call adds `gatewayError`. A successful gateway call returns `{ source: "gateway", ...body }`.

`TRACE_PREDICATES` is every factory predicate except `partOf` and `references`.

## Product graph

If `GATEWAY_URL` is set and the product has documents, the hub calls `get_neighborhood` for each product document id, including the product hub. The first failed call falls back to the draft graph for the whole product.

Draft product graph keeps resolved edges whose relation is a trace predicate and whose subject or object is a product document, or whose object is a child of a product document. Nodes start as product documents except class `Product`. Edge endpoints that are not already nodes become foundation, product, child Acceptance, or Record nodes.

Gateway success still builds nodes from the draft weave plus collected edges.

## Projection

`requestProjection`:

- If `PROJECTOR_URL` is empty, return `{ requested: false, reason: "PROJECTOR_URL is unset. The lake write is stored. Projection waits for the change feed." }`.
- POST `{PROJECTOR_URL}/project?productId=<id>` with no Authorization header.
- Return `{ requested: response.ok, productId, status, body }`. A non-OK response therefore has `requested: false`.
- A thrown fetch is not caught. The write route then returns 500 after the lake put has already succeeded.

Document writes, ontology writes, and `POST /v1/products/:id/project` call this function.

## Local runner

`scripts/local-graph.py` adds sibling `red-rover-graph/src` to `sys.path`, sets `LAKE_ROOT` to the hub corpus, `STORE_BACKEND=memory`, and `REQUIRE_AUTH=false`. It projects all scopes, recomputes published products, watches the lake when not using S3, serves the gateway on 8080 and the projector on 8082 from one memory store. The projector app exposes `POST /project` and `POST /rebuild`. The gateway app exposes `POST /v1/tools/{tool}` and `POST /mcp`.
