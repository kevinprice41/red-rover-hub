# Graph projection

The graph is the hub's documents, externalized by the semantic knowledge engine in `red-rover-graph`. The engine keeps records, document chunks, a typed entity graph, and a code index in ClickHouse. Document bytes stay in S3. A knowledge object points at the hub key and version.

The projector is the only writer of hub edges. It parses the address, the envelope, and the registered sections. It does not mine prose for traceability. Prose is still indexed, so a person can search the requirement text and land on `REQ-01`. The edge from `FLOW-01` to `REQ-01` exists because the document says `specifies`. A file under `registry/agents/` becomes an `Agent` record by the same walk.

```mermaid
flowchart LR
  s3["S3 object bytes"] --> projector["Projector"]
  projector --> record["Record row"]
  projector --> edge["One memory row per edge"]
  projector --> chunks["Knowledge chunks"]
  projector --> code["Code index"]
  record --> ch["ClickHouse"]
  edge --> ch
  chunks --> ch
  code --> ch
```

The product document service does not call ClickHouse. It calls the semantic gateway, which is the supported read path.

## 1. What is written for one document

**Record.** One row whose fields are the envelope scalars and the structured sections. The acceptance row, the state row, and the outcome row are how a reader answers "what is inside this document" without parsing Markdown.

**Edges.** One row per weave edge. The row names the two endpoints and the predicate. Co-occurrence is not the traceability graph.

**Child target.** `TEST-01 verifies REQ-01.AC-1` writes the child entity and a structural `partOf` edge from that child to `REQ-01`. The child has no file. A reader that opens the child is sent to the parent document at that row.

**Prose.** The Markdown body is indexed for search. Chunks are not a source of edges.

**Code.** An `Implementation` writes `implements` and registers the repository and revision on the code plane.

**Structural edges from the path.** `partOf` the product is written with `origin: structural`.

## 2. Namespaces

The org is the client environment. Namespaces follow the corpora:

| Namespace | Holds | Written when |
| --- | --- | --- |
| `foundation-{factoryRelease}` | Factory documents, ontology types, relation verbs | The factory prefix is published |
| `platform-{platformRevision}` | Installed contracts | The platform revision is published |
| `product-{productId}` | That product's documents and every edge it asserts, including edges whose object is a foundation id | The product generation is published |

A product edge that cites `foundation:ADR-OWNERSHIP` stores the object as `doc:foundation:2026.12:ADR-OWNERSHIP` inside the product namespace, and stores `targetNamespace: foundation-2026.12`. The gateway walks the product namespace, and when an edge carries `targetNamespace` it continues there. The service uses `continue_in_foundation` for that hop.

Entity text is the full hub id. Display names live on the record.

## 3. Replacing a document

Keys include the generation, so generation 41 stays readable while generation 42 is written. Publishing moves the pointer. Readers send the generation they were given. A row whose generation is newer than the pointer is invisible to the gateway. The service always sends the generation from `current.json` unless the caller named an older one.

## 4. Reads the service issues

| Question | Gateway tool |
| --- | --- |
| What does this document contain? | `get_document` with `includeBody` |
| What tables are inside it? | `get_structure` |
| Neighborhood an author can draw | `get_neighborhood` with the factory vocabulary, 2 hops |
| One predicate | `traverse` |
| Foundation document on the other side of `conformsTo` | `continue_in_foundation` |
| Implementation | `get_symbol` |
| Impact of a change | `analyze_impact` |
| Sources for a finding | `get_provenance` |
| Requirements with no flow | `coverage` |
| Findings on this generation | `get_validation` |
| Search prose | `search` |
| Documents in one SDLC stage | `query_stage` |
| Registry entries for one stage | `query_registry` with `stage` |

`get_neighborhood` without a vocabulary filter is rejected. The service always sends the factory predicate list.

## 5. Worked walk

An implementation agent given `SYM-01` at generation 42:

```text
product namespace product-{productId}
  SYM-01     implements      CMP-01
  CMP-01     realizes        SPEC-01
  SPEC-01    specifies       REQ-01
  REQ-01     record.acceptance[AC-1]
  CMP-01     extends         doc:foundation:2026.12:PRIM-STATUS
  ADR-01     conformsTo      doc:foundation:2026.12:ADR-OWNERSHIP
  SPEC-01    usesTechnology  doc:foundation:env-184:PLAT-EKS
```

That is three hops to the requirement, then a record read for the acceptance table. `conformsTo` continues in the factory namespace. `usesTechnology` continues in the installed foundation namespace. The service returns the same walk. The validator UI draws it on the document page.

## 6. What the projection refuses to treat as truth

| Behavior | How the hub uses it |
| --- | --- |
| Co-occurrence edges | Avoided for documents. Coverage queries ignore them. |
| Extracted triples from prose | Extraction stays off for hub writes. A suggestion is a finding, not an edge. |
| Alias folding | Entity keys are the full hub id. |
| Walks capped at four hops | Typed walks for interactive context. Coverage for whole-product questions. |
| Graph rows lagging a failed projection | The generation stays unpublished until record and edge rows are present. |

## 7. Rebuild

Deleting the graph database and running the projector over the current pointers reproduces the records, the edges, the chunks, and the code-index registrations from the version ids in the generation manifests. Foundation namespaces are rebuilt before product namespaces so a `conformsTo` target exists when the product edge is checked.

The S3 version is the one that wins.
