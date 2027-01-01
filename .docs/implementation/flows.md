# Flows

Current flows as implemented.

## Read a product document

```mermaid
sequenceDiagram
  participant UI as Validator UI
  participant Hub as document-hub
  participant KC as Keycloak JWKS
  participant RBAC as rbac
  participant Lake as Lake
  participant GW as semantic-gateway
  UI->>Hub: GET /v1/documents?key&productId
  Hub->>Hub: parseKey
  Hub->>KC: JWKS RS256 verify when REQUIRE_AUTH=true
  Hub->>RBAC: GET /v1/subjects/{sub}/access
  Hub->>Lake: cited version or live get
  Hub->>Hub: parse with composed ontology extras
  Hub->>Hub: authorize read on document labels
  alt GATEWAY_URL set and get_document succeeds
    Hub->>GW: POST /v1/tools/get_document
    GW-->>Hub: record and body
  else draft
    Hub->>Hub: weave lookup
  end
  Hub-->>UI: document, writable, cited, graph
```

If a product projection `current.json` and generation manifest exist, GET resolves the cited `versionId` from manifest sources. This checkout has no product-a or product-b pointer, so seed product reads return the live file. A caller whose grants do not cover the document labels receives 403. With `REQUIRE_AUTH` unset, the local caller is fully allowed.

## Write a product document

```mermaid
sequenceDiagram
  participant Client
  participant Hub
  participant KC as Keycloak JWKS
  participant RBAC as rbac
  participant Lake
  participant Proj as projector
  Client->>Hub: PUT /v1/documents
  Hub->>KC: JWKS RS256 verify when REQUIRE_AUTH=true
  Hub->>RBAC: GET /v1/subjects/{sub}/access
  Hub->>Hub: authorize product
  Hub->>Hub: refuse projection, foundation ontology, non-product, design-system
  Hub->>Hub: parse, authorize write on labels, optional stage write check
  Hub->>Lake: put key
  Hub->>Proj: POST /project?productId= when PROJECTOR_URL is set
  Hub-->>Client: versionId, parsed document, projection result
```

A write may send `raw` Markdown or a link-only `{ predicate, target }`. Optional `stage` limits writable collections. The put does not pass an expected etag.

## Design-system resolution

```mermaid
flowchart LR
  PM[product.md]
  PM --> CL[clientId]
  PM --> DS[designSystem]
  CL --> File[clients/clientId/design-system/designSystem.md]
  DS --> File
  File --> Virtual[products/productId/design-system/designSystem.md]
```

The product path is virtual. GET validates the pin. PUT is forbidden. Product-a pins `DS-01` on `CLI-01`. Product-b has no design-system pin.

## Weave

`loadDocuments()` lists foundation and product keys, parses them, and injects client design-system documents under the virtual product key. `buildWeave()` scopes foundation documents to the `factoryRelease` and `platformRevision` pins, rewrites foundation edge targets, and records unresolved product references as findings. Product `/v1` list, search, graph, coverage, validation, updates, and generation routes then keep only weave documents whose labels the caller can `read`.

## Graph read

When `GATEWAY_URL` is set, product graph calls `get_neighborhood` once per product document. Any failed call falls back to the draft graph. Other graph routes call one gateway tool and fall back independently.

## Ontology write

`PUT /v1/ontology` writes product objects or a product extension. Foundation ontology writes are rejected before authentication. A product write authenticates, authorizes the product, and requires `write` on `rr:product:<id>`. Product object writes bump versions, snapshot versions, and sync `extension.yaml` plus reference Markdown. After a successful write the service requests projection.

## Hydration

`npm run hydrate` runs only on a filesystem lake. It reads `corpus/registry/**`, maps entries through `corpus/registry-pages.json`, and writes registry Markdown plus ontology reference pages. The ledger is `corpus/.hydration/sync.sqlite`.

## Coverage to update

```mermaid
flowchart LR
  Cov[coverage] --> Plan[planUpdates]
  Val[validation findings] --> Plan
  Plan --> Item[update item]
  Item --> Write[PUT /v1/documents link]
  Write --> Proj[projector]
```

Unmet requirements propose `specifies` on a DesignFlow. Unverified requirements propose `verifies` on a Verification. Unapplied foundation decisions propose `conformsTo` on a product Decision.

## Image and promotion

```mermaid
flowchart LR
  CI[ci.yaml] --> Checks[typecheck check build manifests]
  Main[push main or tag] --> Deploy[deploy-eks.yaml]
  Deploy --> Image[linux/arm64 ECR]
  Image --> Scan[scan gate]
  Scan --> PR[GitOps PR]
  Registry[corpus/registry push] --> Dispatch[promote-catalog.yaml]
  Dispatch --> Harness[harness promote.yaml]
```

`deploy-eks.yaml` never receives a kubeconfig. Flux applies the merge. Promote writes `environments/<client>-<environment>/products/document-hub`.
