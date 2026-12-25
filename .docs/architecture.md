# Architecture

The hub has three surfaces that share one contract. The lake holds the bytes. The graph engine projects and serves those bytes. The product document service is how an agent or another cluster caller reads the store, reads the graph, and writes the next document version. The browser UI validates that service.

![Service placement](visuals/workbench.svg)

## 1. Processes

```mermaid
flowchart TB
  callers["Agents and cluster callers"] --> hub["Product document service · apps"]
  validator["Validator UI"] --> hub
  hub --> lake["Document lake"]
  hub --> gateway["Semantic gateway · knowledge"]
  lake --> queue["Change queue"]
  queue --> projector["Projector · knowledge"]
  projector --> loom["ClickHouse loom"]
  projector --> pointer["current.json"]
  loom --> runtime["Semantic runtime"]
  runtime --> knowledge["ClickHouse knowledge"]
  gateway --> loom
  gateway --> knowledge
  gateway --> lake
```

| Process | Repository | Reads | Writes |
| --- | --- | --- | --- |
| Product document service | `red-rover-hub` | Product and foundation prefixes, gateway tools, `current.json` | `documentation/products/{productId}/` |
| Projector | `red-rover-graph` | Foundation and product prefixes, the change queue | `loom`, `documentation/projections/` |
| Semantic runtime | `red-rover-graph` | `loom`, observations, `current.json` | `knowledge` |
| Semantic gateway | `red-rover-graph` | `loom`, `knowledge`, document bytes at the cited version | Nothing |

The product document service is the writer named in the lake contract. It runs in namespace `apps`. The projector, semantic runtime, and semantic gateway stay in namespace `knowledge`. The gateway remains cluster DNS: `semantic-gateway.knowledge.svc:8080`. The projector is `projector.knowledge.svc:8080`.

## 2. What the service is for

A reader of the lake alone can open a Markdown file. A reader of the graph alone can walk an edge. The service joins those two reads so an update lands on the document that owns the missing fact.

| Question | Lake | Graph | Service |
| --- | --- | --- | --- |
| What does this document contain? | Markdown at a version | Record fields and tables | Both, with the generation anchor |
| What does this document cite? | Link sections | Typed one-hop edges | Neighborhood drawn from the gateway |
| Which requirements have no flow? | Manual search | Coverage | Coverage, then the owning document |
| How do I add a `specifies` link? | Edit the flow document | No write tool | Write the file, then request projection |

## 3. Alignment with the graph engine

The service calls the same read tools the gateway already publishes:

| Tool | Service use |
| --- | --- |
| `get_document` | Record plus Markdown at the generation version |
| `get_structure` | Tables only |
| `get_neighborhood` | Typed traverse, vocabulary filter, default 2 hops |
| `traverse` | One predicate, transitive for `dependsOn` |
| `continue_in_foundation` | Open `conformsTo`, `usesTechnology`, `extends`, or `constrainedBy` in the foundation namespace |
| `get_symbol` | Implementation record and `implements` |
| `coverage` | Unmet requirements, unverified requirements, unapplied decisions, digest mismatches |
| `get_validation` | Manifest findings and derived findings |
| `search` | Prose search that lands on a hub id |
| `get_context` | JSON-LD of one document and its one-hop neighborhood |

When the gateway is unreachable, the service parses the lake itself and builds a draft weave. That draft is labeled unpublished. It is an authoring aid. The published generation remains the graph the gateway serves.

## 4. Write rules

| Writer | May write | May not write |
| --- | --- | --- |
| Product document service | `documentation/products/{productId}/` | Foundation prefixes, another product, `documentation/projections/` |
| Platform publisher | `documentation/foundation/{release}/` | Product prefixes |
| Platform install | `documentation/foundation/platform/{revision}/`, including `registry/` | Factory release objects, product prefixes |
| Projection worker | `documentation/projections/` | Source documents |

A service write puts a new object version. It does not overwrite a published generation's cited bytes; S3 versioning keeps the cited version. After the put, the service asks the projector to project. The pointer moves only when the projector's gates pass.

## 5. Tenancy and placement

One environment has one lake, one Loom org, and one product document service. A call names one product. Foundation documents are readable without a product scope. Product documents require that product in the caller's scope.

The service image is a product image: `red-rover/<client>/<environment>/app`, tag `document-hub-<git-sha>`, digest pinned by GitOps. Hosted GitHub runners never receive a kubeconfig. Promotion is a pull request on `red-rover-gitops`. Flux applies the merge.

## 6. Boundaries

| Boundary | Rule |
| --- | --- |
| Asserted edges | Only the projector writes them, from the documents |
| Service writes | Markdown objects under a product prefix |
| Graph reads | Gateway tools, with a vocabulary filter |
| Derived findings | Shown beside the document. Not copied into Markdown as edges |
| Foundation corpus | Read-only in the service |
| Co-occurrence | Not a traceability API. Neighborhood walks send the factory vocabulary |
