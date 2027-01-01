# Ontology

Foundation ontology files are read-only. Product writes go to product ontology keys. Client and industry extensions compose into the product ontology when `product.md` pins them.

## Keys

| Prefix | Role |
| --- | --- |
| `documentation/foundation/<release>/ontology/` | Factory ontology |
| `documentation/products/<id>/ontology/` | Product extension, objects, versions, references |
| `documentation/clients/<id>/ontology/` | Client extension |
| `documentation/industries/<id>/ontology/` | Industry extension |

Product ontology keys recognized by `isProductOntologyKey`: `extension.yaml`, `manifest.yaml`, `objects/`, `versions/`.

## Foundation read

`GET /v1/ontology` authenticates and requires `read` on `rr:foundation`. It reads these files under `documentation/foundation/<release>/ontology/`:

- `manifest.yaml`
- `types.yaml`
- `relations.yaml`
- `vocabulary.ttl`
- `shapes.ttl`
- `policy.ttl`

Missing files become empty strings. Foundation objects are listed from `objects/` and pinned from each object's `ontologyVersion`, default 1.

The payload includes `release`, `factoryRelease`, `ontologyVersion`, `source`, `files`, `versions`, `objects`, `objectPins`, `types`, `relations`, `classes`, `predicates`, and `immutable: ["foundation"]`.

`classes` is the sorted `FOUNDATION_CLASSES` set: foundation and product collection classes plus Product, Agent, Skill, Tool, Script, RegistryWorkflow, PublicApi, Artifact, Actor.

## Scope merge

`loadScopeOntologies` reads `clientId` and `industryId` from `product.md`. Industry is merged first, then client. Client overrides industry on the same name.

A scope with object pins in `manifest.yaml` loads versioned objects, falling back to current objects, and composes an extension. A scope with no pins parses `extension.yaml`.

## Product read

`readProductObjects` loads the product manifest pins and the versioned object bodies. A missing pinned object throws.

If the manifest has any object pins, the product extension is composed from those objects. Otherwise `extension.yaml` is parsed.

`GET /v1/products/:id/ontology` authenticates, authorizes the product, and requires `read` on `rr:product:<id>`. `productOntologyPayload` returns product id, factory release, client and industry ids, object pins, object bodies, generated reference Markdown, foundation payload, merged extension, product-only extension, scope ontologies, predicates, writable kinds, immutable layers, and the manifest key.

## Validation

Names must match `^[A-Za-z][A-Za-z0-9]*$`. Product names cannot redefine foundation classes, factory predicates, `violates`, `observedListener`, `observedDecision`, `classifiedAs`, or names already in the composed scope extension.

A product class must subclass a known class and cannot subclass itself. A product predicate needs domain and range. Ends may be known classes, concepts, `Any`, or `Child`.

## Product object write

`writeProductObjects` serializes writes per product id.

1. Load current manifest, foundation objects, and current product objects.
2. Unless replace, keep existing pins.
3. For each incoming object, compute the next version. Unchanged bodies keep the current version. Changed bodies increment. New objects start at 1. Two pin passes settle cross-references.
4. Validate the composed candidate against scope ontologies.
5. Snapshot each written version. A conflicting existing snapshot throws.
6. Write the manifest if changed.
7. Write current object YAML and `ontology/reference/<kind>/<name>.md`.
8. Write composed `extension.yaml`.

`PUT /v1/ontology` with `object` or `objects` uses this path without replace. `PUT` with `raw` parses an extension and calls `writeProductExtension`, which writes with replace. A foundation key is 403 before authentication. A product write requires `write` on `rr:product:<id>`.

Object writes pin `subclassOf`, `domain`, `range`, and `targetClass` to current versions when the caller omitted a version.

## Reference Markdown

`ontologyReference` writes a heading, definition, layer, kind, version, and optional subclass/domain/range/targetClass lists. The file has no YAML frontmatter. `parseKey` rejects it, so it is not a hub document. Hydration also rewrites these files from current product objects.

## Current seed

Product-a ontology manifest currently pins:

- concepts `RecordOwner: 2`
- classes `OwnedRequirement: 1`
- predicates `ownedBy: 1`

`RecordOwner` currently carries `note: self-check` because `npm run check` writes that object. Version 1 remains under `versions/concepts/RecordOwner/1.yaml`.

Product-b pins `CancelFlow: 1` and `CancelDesignFlow: 1`.

CLI-01 pins `CLI01Term: 1` and `RecordOwnerUser: 1`. IND-01 pins `IND01Practice: 1`. CLI-02 pins `CLI02Term: 1` and `CancelOwnerUser: 1`. IND-02 pins `IND02Practice: 1`.

Foundation `2026.12` ontology version is `1`.
