# Document contract

**Documents on the lake are the authority. Their structure is the weave. The graph is a projection of that structure into ClickHouse through the semantic knowledge engine.**

A requirement, a screen flow, an architecture decision, a code symbol, and a platform decision are the same kind of object. Each one has an address, an envelope, a typed body, and links to other documents. Product work uses that shape to connect a new requirement to a design and a design to code. The same shape connects that work to the platform documents installed with every client. Nothing in the graph is authored on its own. When the documents change, the projection is built again.

This model follows the Red Rover design narrative: ideation and discovery, product design, technical design, development, release, and the four lenses that meet on one domain operation. A flow `satisfies` requirements, a specification `realizes` a flow, and a code symbol `implementsSpec` the specification.

![Four layers of one document](visuals/document-shape.svg)

## 1. One document shape

Every hub document is four layers. The path supplies the first. The file supplies the next two. Object storage supplies the fourth.

| Layer | Where it lives | What it contributes |
| --- | --- | --- |
| Address | Object key | Corpus, scope, collection, local id. The collection selects the class before the body is read. |
| Envelope | YAML frontmatter | Identity, status, schema version, and the typed links. |
| Body | Markdown under a closed set of headings | What the document *contains*: prose, tables with fixed columns, and link sections that repeat the envelope. |
| Anchor | Bucket, version id, content hash | Which bytes a generation cited. |

```mermaid
flowchart TB
  key["Address · object key"]
  env["Envelope · YAML identity and typed links"]
  body["Body · closed headings"]
  prose["Prose heading → search chunks"]
  table["Table heading → child records"]
  links["Link heading → one edge per target"]
  anchor["Anchor · bucket, version, hash"]
  key --> env --> body
  body --> prose
  body --> table
  body --> links
  key --> anchor
```

```text
documentation/{corpus}/{scope}/{collection}/{localId}.md
```

| Segment | Example | Selects |
| --- | --- | --- |
| corpus | `product` | Foundation release or this client's product |
| scope | `intake-recovery` | Which product, or which factory / platform release |
| collection | `requirements` | The class, before the body is read |
| localId | `REQ-014` | The document. Matches frontmatter `id` |

A file contributes one document. A table row inside it contributes a child record with its own id (`REQ-014.AC-1`). A heading does not become a node. A folder does not become a node. The folder selects the class; the file is the document.

### 1.1 Envelope

```yaml
id: REQ-014
type: Requirement
name: Resume an active draft
status: approved          # draft | in-review | approved | superseded
schemaVersion: "1.0"
supportedBy:
  - SRC-01
realizedBy:
  - OP-resumeDraft
```

`id` equals the filename stem. `type` equals the class of the collection. `schemaVersion` names the section contract for that class. Object-valued keys are the weave. Scalar keys are fields. A key the collection does not declare is a finding, and it is not projected as an edge.

Links inside one product use a bare local id. A link into the foundation corpus uses a prefixed id:

```yaml
conformsTo:
  - foundation:ADR-OWNERSHIP
runsOn:
  - foundation:PLAT-EKS
```

Foundation documents do not carry product ids. The product always points at the platform. A platform release can be copied into every client without rewriting it for that client.

`supportedBy` on a requirement and `informedBy` on a product decision are the authored inverses of `supports` and `informs`. The factory vocabulary accepts both directions. Incoming names such as `satisfiedBy` stay computed at read time unless a class contract lists them as envelope keys.

### 1.2 Body

Headings are one of three kinds. The collection schema names which headings a type uses.

| Kind | Heading role | Becomes |
| --- | --- | --- |
| Prose | Narrative the author owns | Search chunks. No edges. |
| Table | A fixed header row | Child records, one per body row. |
| Links | Heading text is a predicate | One edge per list item. The link target is a local id or a relative path inside the corpus. |

```mermaid
flowchart LR
  file["FLOW-03.md"]
  file --> doc["Document FLOW-03"]
  file --> rows["State rows<br/>active · expired · denied"]
  file --> sat["satisfies → REQ-014"]
  file --> uses["uses → RecoveryCard"]
```

A link section runs from its heading to the next heading of the same or higher level. Link text is for the reader. The target is the edge. A wikilink anywhere else (`[[REQ-014]]`) is a `references` edge. `references` records that a person pointed at another document. It does not satisfy a predicate the schema requires, such as `satisfies` or `conformsTo`.

When the envelope and a link section name the same edge, the projection keeps one edge and records both sites. When they disagree, the projection publishes the envelope and records a finding that names the section.

### 1.3 What each class contains

These are the section contracts. A class may add prose headings; those stay prose. The headings below are the ones the projector reads as data.

| Class | Collection | Required structure | Weave |
| --- | --- | --- | --- |
| DiscoveryRun | `discovery` | `question`, `findings` (table: `id`, `statement`, `evidence`) | `cites` evidence |
| SourceEvidence | `evidence` | `origin`, `excerpt` | `supports` requirements |
| Requirement | `requirements` | `behavior`, `acceptance` (table: `id`, `given`, `when`, `then`) | `supportedBy` evidence, `realizedBy` operations |
| DesignFlow | `product-design` | `states` (table: `state`, `actor`, `screen`, `action`) | `satisfies` requirements, `uses` components |
| ComponentContract | `components` | `states` (table: `state`, `eligibility`, `renders`) | `extends` a design-system primitive |
| DomainOperation | `domain` | `entity`, `operation`, `effect` | `allocatedTo` a service, `constrainedBy` decisions |
| ArchitectureDecision | `architecture` | `decision`, `rationale`, `consequences` | `informedBy` flows, `conformsTo` foundation decisions, `guides` specifications |
| Specification | `specifications` | `outcomes` (table: `state`, `result`, `effect`) | `realizes` flows, `runsOn` installed contracts |
| BuildTask | `work` | `doneWhen`, `order` | `implements` specifications, `dependsOn` tasks |
| CodeSymbol | `code-symbols` | `path`, `symbol`, `revision`, `sourceSha256` | `implementsSpec` specifications |
| TestEvidence | `tests` | `procedure`, `result` | `verifies` a requirement or `REQ-014.AC-1` |
| Change | `changes` | `revision`, `summary` | `guidedBy` decisions, `shipsIn` a release |
| Release | `releases` | `build`, `environment`, `changes` table | `measuredBy` signals |
| ProductionSignal | `signals` | `measure`, `observation` | `informs` a discovery run |
| PlatformDecision | `decisions` | `rule`, `rationale`, `archetypes` (table: `archetype`, `obligation`) | `constrains` the archetype, `dependsOn` other foundation decisions |
| StackContract | `stack` | `boundary`, `provides` (table: `name`, `guarantee`) | `dependsOn` other contracts |
| Workflow | `sdlc` | `entry`, `skills`, `tools` | `targets` an operation class |
| Primitive | `design-system` | `tokens`, `states` | structural membership in the design system |
| Service | `services` | `archetype`, `repository` | `constrainedBy` platform decisions, `runsOn` installed contracts |

`product.md` sits at the product root. It is the product document: name, `factoryRelease`, and `platformRevision`. Every other product document is `partOf` that product because of its path. The author does not write `partOf`.

Child ids are `{localId}.{rowId}` from a table's `id` column, or `{localId}.{n}` when the schema has no id column. A test may `verifies` either the requirement or one acceptance row. The row is not a separate file. The projector checks that the parent table contains it.

## 2. Two corpora, one contract

![Two corpora, one contract](visuals/corpora.svg)

```mermaid
flowchart TB
  subgraph factory["Factory release · same bytes in every client"]
    ont["Ontology and workflows"]
    prim["Design-system primitives"]
    adr["Platform decisions"]
  end
  subgraph installed["Installed platform · solutions this environment listed"]
    plat["PLAT-EKS · document store · ClickHouse · …"]
  end
  subgraph product["Product corpus · this client"]
    pin["product.md pins both"]
    work["Requirements, flows, decisions, code, releases"]
  end
  pin --> factory
  pin --> installed
  work -->|"conformsTo · extends · targets"| factory
  work -->|runsOn| installed
```

The factory release is the same bytes in every client at a given version. The installed-platform set is the slice of that opinionated architecture which this environment's deployment record listed. An environment without EKS does not contain `PLAT-EKS`. A product that `runsOn` it fails publication until that solution is installed.

`product.md` pins both:

```yaml
id: intake-recovery
type: Product
name: Intake recovery
schemaVersion: "1.0"
factoryRelease: "2026.12"
platformRevision: "env-184"
```

Links of the form `foundation:ADR-OWNERSHIP` resolve in `factoryRelease`. Links of the form `foundation:PLAT-EKS` resolve in `platformRevision`. Moving a product to a newer factory release is a change to `product.md`, which re-resolves every foundation link and publishes a new generation.

### 2.1 The seam

A product architecture decision is valid when each `conformsTo` target exists in the pinned factory release and the product decision's service archetype appears in that platform decision's `archetypes` table. A specification or service is valid when each `runsOn` or `constrainedBy` foundation target exists in the pinned platform revision.

```yaml
id: ADR-007
type: ArchitectureDecision
name: Draft ownership on resume
status: approved
schemaVersion: "1.0"
archetype: domain-api
informedBy:
  - FLOW-03
conformsTo:
  - foundation:ADR-OWNERSHIP
  - foundation:ADR-DOMAIN-API
guides:
  - SPEC-recovery-api
```

```mermaid
flowchart LR
  flow["FLOW-03"] -->|informs| adr7["ADR-007<br/>product rule"]
  adr7 -->|guides| spec["SPEC-recovery-api"]
  adr7 -->|conformsTo| own["ADR-OWNERSHIP<br/>platform rule"]
  adr7 -->|conformsTo| api["ADR-DOMAIN-API"]
  op["OP-resumeDraft"] -->|constrainedBy| adr7
```

`ADR-OWNERSHIP` is the platform rule: a domain API checks the caller against the record owner. `ADR-007` is the product rule: resume of an intake draft applies that rule to `OP-resumeDraft`. The coding agent reads both. The foundation document stays free of intake-recovery ids, so the next client receives the same file.

### 2.2 Four lenses, one operation

![Four lenses on one operation](visuals/four-lenses.svg)

The narrative joins four independently maintained sets on a single domain operation. In the hub those sets are collections, and the join is an edge onto `DomainOperation`.

| Lens | Documents | How it meets the operation |
| --- | --- | --- |
| SDLC registry | `Workflow`, skills and tools in its body | `targets` the operation class |
| Software domain | `Requirement`, `DomainOperation`, `Service` | requirement `realizedBy` the operation; operation `allocatedTo` the service |
| Platform model | `PlatformDecision`, product `ArchitectureDecision` | operation `constrainedBy` the product decision; product decision `conformsTo` the platform decision |
| Repository graph | `CodeSymbol`, `TestEvidence`, `Change` at a revision | symbol `implementsSpec` the specification that `realizes` the flow that `satisfies` the requirement |

`OP-resumeDraft` is the hub of the intake story the narrative tells. The same pattern holds for any later operation. A new product adds documents in these collections and points them at the foundation decisions already in the bucket.

## 3. The chain the narrative walks

![Intake recovery chain](visuals/intake-chain.svg)

Intake recovery, written as the edges the documents hold. Foundation documents sit in the bottom band. Product documents stay in the stage they were filed.

```mermaid
flowchart TB
  subgraph disc["Discovery"]
    SRC["SRC-01"]
    REQ["REQ-014"]
    AC["REQ-014.AC-1"]
  end
  subgraph des["Product design"]
    FLOW["FLOW-03"]
    CARD["RecoveryCard"]
  end
  subgraph arc["Architecture"]
    ADR["ADR-007"]
    SPEC["SPEC-recovery-api"]
    OP["OP-resumeDraft"]
  end
  subgraph build["Development"]
    SYM["SYM-recovery-handler"]
    TEST["TEST-52"]
    CHG["CHG-042"]
  end
  subgraph ship["Release"]
    REL["REL-018"]
    SIG["SIG-completion"]
    RUN["RUN-015"]
  end
  subgraph found["Foundation · every client"]
    PRIM["PRIM-STATUS"]
    OWN["ADR-OWNERSHIP"]
    DAPI["ADR-DOMAIN-API"]
  end
  SRC -->|supports| REQ
  AC -->|partOf| REQ
  FLOW -->|satisfies| REQ
  FLOW -->|uses| CARD
  CARD -->|extends| PRIM
  FLOW -->|informs| ADR
  ADR -->|conformsTo| OWN
  ADR -->|guides| SPEC
  SPEC -->|realizes| FLOW
  REQ -->|realizedBy| OP
  OP -->|constrainedBy| ADR
  OP -->|constrainedBy| DAPI
  SYM -->|implementsSpec| SPEC
  TEST -->|verifies| AC
  CHG -->|guidedBy| ADR
  CHG -->|shipsIn| REL
  REL -->|measuredBy| SIG
  SIG -->|informs| RUN
```

Store pickup is the same chain with fewer stations. A product that also records an architecture decision adds `conformsTo` toward the foundation decision for ownership or inventory. The foundation file is already in the bucket.

The return edge from a production signal into the next discovery run is how the narrative closes the loop. The signal cites the release and the measure. The next discovery run `cites` that signal the same way it cites an interview note.

## 4. Vocabulary

Predicates are a closed list shipped in the factory release (`relations.yaml`). The projector rejects a predicate that is not on the list. Domain words such as "resume" or "jacket" belong in the prose and in the `name` field. They are not new predicates.

| Predicate | From | To | Read as |
| --- | --- | --- | --- |
| `supports` | SourceEvidence | Requirement | the source supports the requirement |
| `supportedBy` | Requirement | SourceEvidence | authored inverse of `supports` |
| `cites` | DiscoveryRun | SourceEvidence, ProductionSignal | the run used this source |
| `satisfies` | DesignFlow | Requirement | the flow delivers the requirement |
| `uses` | DesignFlow | ComponentContract | the flow mounts this component |
| `extends` | ComponentContract | Primitive | product component extends a platform primitive |
| `realizedBy` | Requirement | DomainOperation | the operation carries the requirement |
| `informs` | DesignFlow, ProductionSignal | ArchitectureDecision, DiscoveryRun | the source is an input to the target |
| `informedBy` | ArchitectureDecision | DesignFlow | authored inverse of `informs` |
| `conformsTo` | ArchitectureDecision | PlatformDecision | product rule applies a platform rule |
| `guides` | ArchitectureDecision | Specification | the decision bounds the spec |
| `constrainedBy` | DomainOperation, Service | ArchitectureDecision, PlatformDecision | the operation is bound by the decision |
| `realizes` | Specification | DesignFlow | the spec implements the flow |
| `implements` | BuildTask | Specification | the task builds the spec |
| `dependsOn` | BuildTask, PlatformDecision, StackContract | same class | order or prerequisite |
| `implementsSpec` | CodeSymbol | Specification | the symbol is the code for the spec |
| `verifies` | TestEvidence | Requirement or a child id | the test exercises that behavior |
| `guidedBy` | Change | ArchitectureDecision | the change followed the decision |
| `shipsIn` | Change | Release | the change is in this release |
| `measuredBy` | Release | ProductionSignal | the signal observes the release |
| `allocatedTo` | DomainOperation | Service | the service owns the operation |
| `runsOn` | Service, Specification | StackContract | the work runs on this installed contract |
| `targets` | Workflow | DomainOperation | the factory workflow applies to this operation |
| `partOf` | any product document | Product | structural, from the path |
| `references` | any | any in scope | wikilink outside a predicate section |

Incoming edges (`satisfiedBy`, `implementedBy`, `extendedBy`, and a release's list of changes) are computed when a reader asks for them. The document that owns the decision writes the edge. `FLOW-03` says `satisfies REQ-014`. A release lists its changes in a `changes` table; each listed id must have a `shipsIn` edge from that change, and a mismatch is a finding.

`dependsOn` is the one transitive predicate. A reader asking for the task order walks it. Other predicates are one hop and are composed by the reader (`implementsSpec`, then `realizes`, then `satisfies`).

## 5. Identity and scope

```text
doc:{corpus}:{scope}:{localId}
doc:foundation:2026.12:ADR-OWNERSHIP
doc:product:intake-recovery:REQ-014
doc:product:intake-recovery:REQ-014.AC-1
```

`localId` is unique inside a product, and unique inside a foundation release. The full id is what the graph stores, so two products can both have a `REQ-014` and remain distinct. Authors write the short form. The projector expands it.

| Token | Resolves when |
| --- | --- |
| `REQ-014` | A document in the same product has that id. |
| `REQ-014.AC-1` | `REQ-014` has an acceptance row `AC-1`. |
| `foundation:ADR-OWNERSHIP` | That id exists in the product's pinned factory release. |
| `foundation:PLAT-EKS` | That id exists in the pinned platform revision. |
| A relative Markdown path | The destination is a hub document in the same corpus and scope. |
| Any other token | The edge is kept, marked unresolved, and counted as a finding. |

An unresolved product target still publishes. The document is visible and the edge shows the missing id. An unresolved foundation target does not publish that product generation. The previous generation stays current.

## 6. Findings the structure can decide

| Check | Code |
| --- | --- |
| Stem differs from `id` | `identity.stem` |
| `type` differs from the collection class | `identity.type` |
| Duplicate id in the scope | `identity.duplicate` |
| Required field or required section missing | `schema.required` |
| Table header differs from the contract | `schema.table` |
| Unknown envelope key | `schema.closed` |
| Predicate not in the factory vocabulary | `schema.predicate` |
| Envelope and link section disagree | `schema.conflict` |
| Product target missing | `reference.unresolved` |
| Foundation target missing from the pin | `reference.foundation` |
| Archetype absent from the cited platform decision | `conformance.archetype` |
| `runsOn` names a contract this environment did not install | `conformance.platform` |
| Code-symbol digest differs from the blob at `revision` | `code.digest` |
| Code-symbol path is outside the repository bound on the service | `code.path` |

`reference.foundation` and `conformance.*` hold the generation. The other findings publish with the generation and travel in its manifest.

## 7. How this sits on the narrative's stages

```mermaid
flowchart LR
  d["1 · Discovery"] --> p["2 · Product design"]
  p --> a["3 · Architecture"]
  a --> b["4 · Development"]
  b --> r["5 · Release"]
  r -->|signal informs the next run| d
```

| Narrative stage | Documents the stage files | Graph the stage reads |
| --- | --- | --- |
| Ideation and discovery | Discovery runs, source evidence, approved requirements | `supports`, `cites`, prior signals |
| Product design | Flows, component contracts, fixtures in the flow's tables | `satisfies`, `uses`, `extends` into the design system |
| Software architecture | Product decisions, specifications, domain operations | `informedBy`, `conformsTo`, `guides`, `constrainedBy`, `runsOn` |
| Development | Tasks, code symbols, tests, the change at a revision | `implements`, `implementsSpec`, `verifies`, `guidedBy` |
| Release | Release, environment, production signal | `shipsIn`, `measuredBy`, `informs` the next run |

Agents write these files. They do not write graph edges. The next publication rebuilds the projection from the files they wrote. The product document service is the path agents and other callers use onto the same files. The validator UI is the human check of that service.
