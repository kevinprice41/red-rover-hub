# Lake layout

Hub documents live in the client environment's document store. The store is versioned S3, encrypted with the environment documents key, TLS-only, and closed to public access. The hub adds a prefix grammar. It does not add a bucket.

![Lake prefixes and writers](visuals/lake-layout.svg)

The tenant platform describes that store in `red-rover-platform`. The hub uses the split that design already means.

| Role | Platform store | Hub prefix |
| --- | --- | --- |
| Foundation corpus | Foundation docs, or the published half of design-assets | `documentation/foundation/` |
| Product corpus | Product documents, or the client half of design-assets | `documentation/products/` |
| Operational files | Environment bucket | not a hub prefix |
| Projection cache | Same bucket as the corpus it describes | `documentation/projections/` |

Where the install has two buckets, the foundation prefix is on the foundation bucket and the product prefix is on the product bucket. Where the install still has a single design-assets bucket, both prefixes sit on it. The grammar below the corpus root is the same either way.

Writers:

| Writer | May write | May not write |
| --- | --- | --- |
| Platform publisher, at install and at factory upgrade | `documentation/foundation/{release}/` | Any product prefix |
| Platform install, when the deployment record is applied | `documentation/foundation/platform/{platformRevision}/`, including `registry/` | Factory release objects, product prefixes |
| Product document service | `documentation/products/{productId}/` | Foundation prefixes, another product's prefix |
| Projection worker | `documentation/projections/` | Source documents |

```mermaid
flowchart LR
  publisher["Platform publisher"] --> factory["foundation/2026.12/"]
  install["Platform install"] --> revision["foundation/platform/env-184/"]
  service["Product document service"] --> product["products/{productId}/"]
  factory --> worker["Projection worker"]
  revision --> worker
  product --> worker
  worker --> cache["projections/"]
```

A factory release is written once. A later factory version is a new `{release}` prefix. The previous prefix stays so a product still pinned to it can be rebuilt. An installed-platform revision is written when the environment's solution list is applied. Removing a solution writes a new revision that omits that contract; it does not rewrite the old revision.

## 1. Prefixes

```text
documentation/
├── foundation/
│   ├── {factoryRelease}/                 # immutable
│   │   ├── manifest.yaml
│   │   ├── ontology/
│   │   │   ├── manifest.yaml
│   │   │   ├── types.yaml
│   │   │   ├── relations.yaml
│   │   │   ├── vocabulary.ttl
│   │   │   ├── shapes.ttl
│   │   │   ├── policy.ttl
│   │   │   └── objects/{kind}/{name}.yaml
│   │   ├── decisions/
│   │   ├── stack/
│   │   ├── sdlc/
│   │   ├── design-system/
│   │   └── registry/
│   │       ├── agents/
│   │       ├── skills/
│   │       ├── tools/
│   │       ├── workflows/
│   │       ├── scripts/
│   │       ├── components/
│   │       └── solutions/
│   └── platform/
│       └── {platformRevision}/           # immutable, this environment
│           ├── manifest.yaml
│           ├── contracts/
│           └── registry/
│               ├── agents/
│               ├── skills/
│               ├── tools/
│               ├── workflows/
│               ├── scripts/
│               ├── components/
│               └── solutions/
├── products/
│   └── {productId}/
│       ├── product.md
│       ├── ontology/
│       │   ├── manifest.yaml
│       │   ├── extension.yaml
│       │   ├── objects/{kind}/{name}.yaml
│       │   └── versions/{kind}/{name}/{n}.yaml
│       ├── clients/
│       ├── industries/
│       ├── policies/
│       ├── organizations/
│       ├── groups/
│       ├── users/
│       ├── roles/
│       ├── permissions/
│       ├── features/
│       ├── objectives/
│       ├── journeys/
│       ├── interactions/
│       ├── preferences/
│       ├── outcomes/
│       ├── discovery/
│       ├── evidence/
│       ├── requirements/
│       ├── product-design/
│       ├── components/
│       ├── domain/
│       ├── services/
│       ├── architecture/
│       ├── specifications/
│       ├── interfaces/
│       ├── work/
│       ├── implementations/
│       ├── verifications/
│       ├── changes/
│       ├── releases/
│       ├── observations/
│       └── registry/
│           ├── agents/
│           ├── skills/
│           ├── tools/
│           ├── workflows/
│           ├── scripts/
│           └── components/
└── projections/                          # cache, safe to delete
    └── {corpus}/{scope}/{generation}/
        ├── manifest.json
        ├── records.ndjson
        └── links.ndjson
```

A contract file is omitted when the deployment record does not list that solution. `PLAT-CLICKHOUSE` is present when the environment runs the data plane the hub projects into.

`README.md` in a collection is an index for people. The projector skips it. Any other key under a product or release prefix is a foreign object: a finding, no document.

## 2. Path grammar

```text
documentation/foundation/{factoryRelease}/manifest.yaml
documentation/foundation/{factoryRelease}/ontology/{file}
documentation/foundation/{factoryRelease}/ontology/objects/{kind}/{name}.yaml
documentation/foundation/{factoryRelease}/{collection}/{localId}.md
documentation/foundation/{factoryRelease}/registry/{kind}/{localId}.md
documentation/foundation/platform/{platformRevision}/manifest.yaml
documentation/foundation/platform/{platformRevision}/contracts/{localId}.md
documentation/foundation/platform/{platformRevision}/registry/{kind}/{localId}.md
documentation/products/{productId}/product.md
documentation/products/{productId}/ontology/manifest.yaml
documentation/products/{productId}/ontology/extension.yaml
documentation/products/{productId}/ontology/objects/{kind}/{name}.yaml
documentation/products/{productId}/ontology/versions/{kind}/{name}/{n}.yaml
documentation/products/{productId}/{collection}/{localId}.md
documentation/products/{productId}/registry/{kind}/{localId}.md
documentation/projections/{corpus}/{scope}/{generation}/…
```

`{collection}` is one path segment from the collection table in [design.md](design.md). Document ids match `^[A-Z][A-Z0-9]*-[A-Za-z0-9-]+$` (`REQ-01`, `ADR-OWNERSHIP`, `OP-01`, `PLAT-EKS`, `STACK-DATA-PLANE`). The product root id matches the `{productId}` segment.

Code, images, and prototype bundles are not hub documents. An `Implementation` stores `path`, `symbol`, `revision`, and `sourceSha256`. The bytes stay in the repository the service names. A design image may sit beside a flow as an attachment key `documentation/products/{productId}/attachments/{localId}/{file}`. The attachment is not a node.

## 3. Object anatomy

The object body is UTF-8 Markdown. Frontmatter is YAML between the first two `---` lines. The body follows. The same file is what a person reads and what the projector splits.

```markdown
---
id: FLOW-01
type: DesignFlow
name: Carry out the required behavior
status: approved
schemaVersion: "1.0"
specifies:
  - REQ-01
uses:
  - CMP-01
---

# Carry out the required behavior

## states

| state | actor | screen | action |
| --- | --- | --- | --- |
| ready | owner | primary screen | Take the permitted action |

## specifies

- [REQ-01 · Record the required behavior](../requirements/REQ-01.md)
```

S3 user metadata mirrors the envelope so a listing can classify an object without parsing it. The body wins when they differ; reconciliation repairs the metadata.

| Metadata | Source |
| --- | --- |
| `hub-id` | frontmatter `id` |
| `hub-type` | frontmatter `type` |
| `hub-schema` | frontmatter `schemaVersion` |
| `hub-status` | frontmatter `status` |
| `content-sha256` | hash of the object bytes |

Versioning is S3 versioning. Authors put a new version. They do not overwrite a generation that has been published. A delete is a delete marker. The next projection drops that document's contribution and re-resolves edges that targeted its id.

## 4. Manifests that travel with the bytes

The factory manifest is the contract the projector loads for every product pinned to that release. The ontology for that release lives at `documentation/foundation/{factoryRelease}/ontology/`. `relations.yaml` is the foundation predicate table in [design.md](design.md). `types.yaml` is the section contract. `manifest.yaml` names the factory release and the foundation `ontologyVersion`. Each foundation class, predicate, and shape is also a lake object under `objects/{kind}/{name}.yaml`. Those objects are version 1 for the release. The projector treats a factory release whose `types.yaml` and `relations.yaml` disagree as unloadable. Foundation ontology files are immutable. A later factory release is a new prefix.

A product writes only through the ontology API. Each product concept, class, predicate, and shape is a versioned lake object. The current body is `objects/{kind}/{name}.yaml`. Each accepted write stores `versions/{kind}/{name}/{n}.yaml` and advances that object's pin in `manifest.yaml`. An object version pins the versions of the objects it cites. `extension.yaml` is the composed view of the current pins, with stable names. A product object may add concepts, subclasses, predicates, and shapes. It cannot redefine a foundation name. The generation manifest pins the foundation object versions and the product object versions used for that projection. Published OWL, SHACL, and ODRL keep stable IRIs. The full contract, with examples, is [ontology.md](ontology.md).

The platform revision manifest lists solution ids and the contract ids that were written. `product.md` is the only product file that names a factory release and a platform revision.

## 5. Generations

![Generation pointer](visuals/generation.svg)

A generation is an immutable set of object version ids. The pointer is:

```text
documentation/projections/product/{productId}/current.json
```

```json
{
  "corpus": "product",
  "scope": "{productId}",
  "generation": 42,
  "status": "ready_with_findings",
  "factoryRelease": "2026.12",
  "platformRevision": "env-184",
  "publishedAt": "2026-12-14T19:10:00Z",
  "documentCount": 36,
  "edgeCount": 88,
  "unresolvedCount": 1,
  "findingCount": 2
}
```

`current.json` is overwritten by the worker to move the pointer. The generation directory is written once and kept. Rebuilding the graph reads the source versions named in the manifest. Deleting `projections/` loses the cache and the pointer. A full walk of `foundation/` and `products/` can publish a new generation from the documents alone.

## 6. Change feed

Object-created and object-removed events on foundation and product documents and the shared client and industry ontology prefixes enter one queue. Events under `documentation/projections/` are ignored.

```mermaid
flowchart TD
  event["S3 object event"] --> class["Classify the key"]
  class -->|product document| one["Replace that document's rows"]
  class -->|product.md pin changed| full["Reconcile the product against the new pin"]
  class -->|factory or platform prefix| rel["Project that release, then products pinned to it"]
  class -->|projections/| skip["Ignore"]
  class -->|foreign key| foreign["Record path.foreign"]
  one --> gate{"Foundation targets resolve?"}
  full --> gate
  rel --> gate
  gate -->|yes| move["Move current.json"]
  gate -->|no| keep["Leave the pointer on the previous generation"]
```

The service write is an object-created event. Locally, with no queue, the service posts `/project?productId={id}` on the projector when `PROJECTOR_URL` is set.

## 7. Recovery

The lake is sufficient. Restoring a client's knowledge walks the prefixes in pin order: foundation releases, then platform revisions, then products, then a new generation pointer. The graph store can be empty at the start of that walk.
