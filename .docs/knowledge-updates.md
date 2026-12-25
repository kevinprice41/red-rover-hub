# Knowledge updates

Knowledge moves when a document moves. The product document service exists so a coverage gap, a finding, or a missing foundation hop becomes an edit on the document that owns that fact. The validator UI calls the same update route.

![Update loop](visuals/knowledge-update.svg)

## 1. Loop

```mermaid
flowchart LR
  read["Read coverage and validation"] --> plan["Name the owning document"]
  plan --> edit["Edit envelope and link section"]
  edit --> lake["New object version"]
  lake --> project["Projector publishes a generation"]
  project --> read
```

1. Read the published generation: coverage, validation, and the document's neighborhood.
2. For each gap, name the document that is allowed to write the missing edge.
3. Write that document through the service. Add the target to the envelope and to the link section.
4. Save. The lake stores a new version.
5. Request projection. The pointer moves when foundation targets resolve.
6. Read coverage again. Derived findings refresh after the runtime recomputes.

## 2. Who writes which edge

| Gap | Owning document | Edit |
| --- | --- | --- |
| Approved requirement with no flow or specification | A `DesignFlow` or `Specification` | Add `specifies: REQ-…` |
| Approved requirement with no verification | A `Verification` | Add `verifies: REQ-…` or `REQ-….AC-1` |
| Foundation decision with no conforming product decision | A product `Decision` | Add `conformsTo: foundation:ADR-…` and the matching archetype |
| Specification with no component | A `Component` | Add `realizes: SPEC-…` |
| Component with no implementation | An `Implementation` | Add `implements: CMP-…` |
| Unresolved product target | The document that named the missing id | Create the target document, or correct the id |
| Foundation target missing | `product.md` pin, or wait for the install | Do not invent a foundation file from the service |
| Envelope and link section disagree | The same document | Make the two sites name the same targets |
| Code digest mismatch | The `Implementation` | Update `revision` and `sourceSha256` together |

The service proposes the owning document. The caller still writes the sentence. A suggestion is not published as an edge.

## 3. Findings versus derived conclusions

Manifest findings come from the file, the path, and the indexes. Derived findings come from the semantic runtime after the generation is published. Both appear on the Updates screen. Neither is written back into Markdown as a graph row.

`get_validation` returns `derived: pending` when the validation row is older than `publishedAt`. The service still returns manifest findings. Asserted reads do not wait on the runtime.

## 4. Holds

`reference.foundation`, `conformance.archetype`, `conformance.platform`, and `code.digest` can hold a generation. The service keeps returning the previous published generation and lists the hold. The caller fixes the product document or waits for the platform revision. The service does not move `current.json`.

## 5. What stays out of the loop

- Editing ClickHouse rows
- Calling a gateway write, because the gateway has none
- Asking a model to assert an edge
- Copying a derived finding into a link section
- Rewriting a factory release to mention a product id

A rebuild reads foundation, products and the client and industry ontology packages selected by product pins. For registry-page generation, author-owned fields, worker receipts and the sync table, see [local hydration](operations/local.md#keep-a-hub-checkout-in-sync).
