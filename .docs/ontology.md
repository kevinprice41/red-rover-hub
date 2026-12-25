# Ontology

The factory ontology is the closed contract for classes, predicates, shapes, and policy. It lives on the hub lake with the factory release. A product may add concepts, subclasses, predicates, and shapes as versioned objects. Those objects compose with the foundation into one ontology. Documents write stable names. The lake records which object versions were used.

![One composed ontology](visuals/ontology-compose.svg)

Read this page with [lake.md](lake.md) for the path grammar and [design.md](design.md) for the document vocabulary. The graph loads the same files. The harness reads and extends them through the product document service.

## 1. What the ontology is for

The ontology tells the projector which document types exist, which verbs a document may assert, and which shapes the runtime evaluates. Classes sit in five views: foundation, world, product, design, and runtime. World classes are `Client`, `Industry`, `Policy`, `Organization`, `Group`, `User`, `Role`, and `Permission`. A client ontology may subclass `User`. It is not a folder in the graph repository. It is a lake section so industry, client, and product knowledge can extend it.

| Layer | Who writes it | What it may change |
| --- | --- | --- |
| Foundation | Platform publisher, at factory release | Nothing after the release is published |
| Industry | Industry ontology package | Additive objects that cite the foundation |
| Client | Client ontology package | Additive objects that cite foundation or industry |
| Product | Product document service, through `/v1/ontology` | Additive product objects only |

Foundation names stay immutable. A later object cannot redefine `Requirement`, `specifies`, or any other earlier name. A later factory release is a new `{factoryRelease}` prefix.

`product.md` pins the factory release, the platform revision, the client, and the industry. Every product generation for that pin loads that release's foundation ontology, then the industry and client packages, then the product's current object pins.

## 2. Two grains of version

The lake versions ontology **objects**. OWL, SHACL, and ODRL version the **published ontology**. Those are different jobs.

| Grain | What is versioned | Example |
| --- | --- | --- |
| Lake object | One concept, class, predicate, or shape | `ownedBy` version 1 |
| Factory ontology | The foundation contract for a release | `ontologyVersion: "1"` on `2026.12` |
| Published graph | Stable IRIs in Turtle | `rr:Requirement`, `rr:ownedBy` |
| Generation | The resolved set of object versions used to publish | `productObjects.predicates.ownedBy: 1` |

W3C practice versions an ontology or a named graph. It does not version a named class or property. The published graph therefore keeps stable names. The lake keeps object versions so a generation can be rebuilt and so a citation can name the version it used.

Open ends `Any` and `Child` have no versions.

## 3. Foundation files and objects

The foundation ontology for factory release `2026.12` lives at:

```text
documentation/foundation/2026.12/ontology/
```

| File | Role |
| --- | --- |
| `manifest.yaml` | Factory release and foundation `ontologyVersion` |
| `types.yaml` | Classes, required headings, table columns, envelope keys |
| `relations.yaml` | Predicates, domain, range, transitivity |
| `vocabulary.ttl` | RDFS and OWL rendering |
| `shapes.ttl` | SHACL shapes |
| `policy.ttl` | ODRL rendering of platform obligations |
| `objects/{kind}/{name}.yaml` | One foundation object, version 1 for this release |

`types.yaml` and `relations.yaml` remain the projector contract. The object files are the versioned form of the same names. A foundation object cites other foundation objects at version 1.

Example foundation class:

```yaml
id: Requirement
kind: class
layer: foundation
ontologyVersion: 1
factoryRelease: "2026.12"
collection: requirements
view: product
```

Example foundation predicate:

```yaml
id: specifies
kind: predicate
layer: foundation
ontologyVersion: 1
factoryRelease: "2026.12"
domain:
  - id: DesignFlow
    ontologyVersion: 1
    layer: foundation
range:
  - id: Requirement
    ontologyVersion: 1
    layer: foundation
```

`GET /v1/ontology` returns the foundation files, the foundation objects, and the object pins for the requested release.

## 4. Product objects

A product ontology lives at:

```text
documentation/products/{productId}/ontology/
```

| Path | Role |
| --- | --- |
| `manifest.yaml` | Current object pins |
| `objects/{kind}/{name}.yaml` | Current body of one product object |
| `versions/{kind}/{name}/{n}.yaml` | Immutable snapshot of that object version |
| `reference/{kind}/{name}.md` | Human-readable rendering of the accepted object and its citations |
| `extension.yaml` | Composed view of the current pins, with stable names |

`{kind}` is `concepts`, `classes`, `predicates`, or `shapes`.

Seed product-a pins:

```yaml
productId: product-a
factoryRelease: "2026.12"
schemaVersion: "1.0"
objects:
  concepts:
    RecordOwner: 1
  classes:
    OwnedRequirement: 1
  predicates:
    ownedBy: 1
  shapes: {}
```

The current `ownedBy` body pins the versions it cites:

```yaml
id: ownedBy
kind: predicate
layer: product
ontologyVersion: 1
stage: discovery
domain:
  - id: Requirement
    ontologyVersion: 1
    layer: foundation
range:
  - id: RecordOwner
    ontologyVersion: 1
    layer: product
```

`OwnedRequirement@1` cites `Requirement@1`. A class citation is `subclassOf`. A predicate citation is `domain` and `range`. A shape citation is `targetClass`.

![Object versions pin citations](visuals/ontology-citations.svg)

## 5. Citations stay on the object version

An object version pins the versions of the objects it cites. The generation does not independently choose those targets.

If `RecordOwner` later becomes version 2, `ownedBy@1` still cites `RecordOwner@1`. The current product pins can then be:

```yaml
objects:
  concepts:
    RecordOwner: 2
  classes:
    OwnedRequirement: 1
  predicates:
    ownedBy: 1
```

`ownedBy` stays at version 1 until `ownedBy` itself is written again. A new `ownedBy@2` pins the versions that are current at that write, including `RecordOwner@2` if that is the current concept pin.

That is the rule agents follow: read the current pins, then propose an object. The hub fills missing citation versions from those current pins.

## 6. Composition

The projector, the runtime, the gateway, and the admin Ontology tab all compose one ontology:

1. Load the foundation files and foundation objects for the pinned factory release.
2. Load the product manifest pins.
3. Load each pinned product object version.
4. Compose a stable-name extension.
5. Merge that extension onto the foundation.

The composed view uses stable names. `ownedBy` domain is `Requirement`, not `Requirement@1`. The citation versions remain on the object body and in `cites` on the composed view.

`extension.yaml` is that composed view. The authority is the object files and the manifest pins. A reader that still opens `extension.yaml` sees the same names the documents use.

A document may then write:

```yaml
id: REQ-01
type: Requirement
ownedBy:
  - RecordOwner
```

The projector accepts `ownedBy` because the merged ontology contains that verb. It would refuse `inventedBy`.

## 7. Write path

Product ontology writes go through `PUT /v1/ontology`. Direct lake writes of foundation ontology keys are rejected. Product ontology keys are not hub documents.

![Ontology object write path](visuals/ontology-write.svg)

The service accepts three bodies.

One object:

```json
{
  "productId": "product-a",
  "object": {
    "id": "RecordOwner",
    "kind": "concept",
    "definition": "The caller who owns a product record",
    "stage": "discovery"
  }
}
```

Several objects:

```json
{
  "productId": "product-a",
  "objects": {
    "predicates": {
      "ownedBy": {
        "domain": "Requirement",
        "range": "RecordOwner",
        "stage": "discovery"
      }
    }
  }
}
```

A composed extension bundle in `raw`. The hub decomposes that bundle into objects and replaces the product pin set with the objects in the bundle.

On an accepted write the hub:

1. Refuses a foundation key and a reserved foundation name.
2. Pins missing citation versions from the current product and foundation pins.
3. Leaves an unchanged object at its current version.
4. Validates the candidate composition and stores each changed immutable version snapshot.
5. Conditionally advances `manifest.yaml` from the observed head.
6. Refreshes current bodies, readable reference pages and the composed `extension.yaml`.
7. Asks the projector to publish a generation.

`GET /v1/products/:id/ontology` returns the current pins, object bodies, rendered Markdown in `references[kind][id]`, the composed extension, and the foundation payload.

## 8. Generation pins

A generation is an immutable set of object version ids. For a product generation that set includes the ontology objects used to parse and publish it.

![Generation pins the resolved set](visuals/ontology-generation.svg)

The generation manifest records:

```json
{
  "ontology": {
    "factoryRelease": "2026.12",
    "foundationVersion": "1",
    "foundationObjectPins": {
      "classes": { "Requirement": 1 },
      "predicates": { "specifies": 1 }
    },
    "productObjects": {
      "concepts": { "RecordOwner": 1 },
      "classes": { "OwnedRequirement": 1 },
      "predicates": { "ownedBy": 1 },
      "shapes": {}
    },
    "productKey": "documentation/products/product-a/ontology/manifest.yaml"
  }
}
```

Generation 42 can pin `RecordOwner: 1`. After a later write, generation 43 can pin `RecordOwner: 2`. Generation 42 stays readable with the earlier set. A rebuild of generation 42 uses the pins in that generation manifest.

Published Turtle keeps stable IRIs. The runtime hydrates foundation `vocabulary.ttl` and the product class and predicate triples for that generation. SHACL and ODRL stay on the foundation files for the factory release. A product shape is stored as an object and returned on the composed ontology.

## 9. What stays closed

| Request | Result |
| --- | --- |
| Write `documentation/foundation/{release}/ontology/` | Rejected |
| Add a product object named `Requirement` or `specifies` | Rejected |
| Add a class that does not subclass a known class | Rejected |
| Add a predicate without domain and range | Rejected |
| Cite an unknown end | Rejected |
| Write a document verb outside the merged set | Projector finding |

Discovery, design, and architecture agents read the ontology before they write documents. They may propose additive product objects. They may not rewrite foundation files. The harness path is in the harness ontology notes. The graph load and pin path is in the graph ontology notes.

## 10. Seed examples

| Product | Objects |
| --- | --- |
| product-a | `RecordOwner@1`, `OwnedRequirement@1` subclass of `Requirement@1`, `ownedBy@1` from `Requirement@1` to `RecordOwner@1`. Client CLI-01 adds `RecordOwnerUser@1` subclass of `User@1` |
| product-b | `CancelFlow@1`, `CancelDesignFlow@1` subclass of `DesignFlow@1`. Client CLI-02 adds `CancelOwnerUser@1` subclass of `User@1` |

Each seed product also stores `versions/{kind}/{name}/1.yaml` and a composed `extension.yaml` with stable names, `ontologyVersion`, and `cites`. The seed lake is `corpus/`. Local admin Ontology draws the composed model from `GET /v1/ontology` and `GET /v1/products/:id/ontology`, and reads the selected generation pins from `GET /v1/products/:id/generation`.
