# Document contract

**Documents on the lake are the authority. Their structure is the weave. The graph is a projection of that structure into ClickHouse through the semantic knowledge engine.**

A requirement, a screen flow, a decision, an implementation, and a foundation decision are the same kind of object. Each one has an address, an envelope, a typed body, and links to other documents. Product work uses that shape to connect a new requirement to a design and a design to code. The same shape connects that work to the foundation documents installed with every client. Nothing in the graph is authored on its own. When the documents change, the projection is built again.

This model follows the Semantic Knowledge Engine concept: an opinionated foundation plus world, product, design, and runtime views. A specification `specifies` a requirement, a component `realizes` the specification or a feature, and an implementation `implements` the component.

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
documentation/{corpus}/{scope}/registry/{kind}/{localId}.md
```

| Segment | Example | Selects |
| --- | --- | --- |
| corpus | `product` | Foundation release or this client's product |
| scope | `{productId}` | Which product, or which factory / platform release |
| collection | `requirements` | The class, before the body is read |
| registry kind | `agents` | The registry class under `registry/` |
| localId | `REQ-01` | The document. Matches frontmatter `id` |

A file contributes one document. A table row inside it contributes a child record with its own id (`REQ-01.AC-1`). A heading does not become a node. A folder does not become a node. The folder selects the class; the file is the document.

### 1.1 Envelope

```yaml
id: REQ-01
type: Requirement
name: Record the required behavior
status: approved          # draft | in-review | approved | superseded
schemaVersion: "1.0"
derivedFrom:
  - SRC-01
realizedBy:
  - OP-01
```

`id` equals the filename stem. `type` equals the class of the collection. `schemaVersion` names the section contract for that class. Object-valued keys are the weave. Scalar keys are fields. A key the collection does not declare is a finding, and it is not projected as an edge.

Links inside one product use a bare local id. A link into the foundation corpus uses a prefixed id:

```yaml
conformsTo:
  - foundation:ADR-OWNERSHIP
usesTechnology:
  - foundation:PLAT-EKS
```

Foundation documents do not carry product ids. The product always points at the platform. A platform release can be copied into every client without rewriting it for that client.

`constrainedBy` on an operation and `informedBy` on a product decision are authored inverses. The factory vocabulary accepts both directions. Incoming names such as `specifiedBy` stay computed at read time unless a class contract lists them as envelope keys.

### 1.2 Body

Headings are one of three kinds. The collection schema names which headings a type uses.

| Kind | Heading role | Becomes |
| --- | --- | --- |
| Prose | Narrative the author owns | Search chunks. No edges. |
| Table | A fixed header row | Child records, one per body row. |
| Links | Heading text is a predicate | One edge per list item. The link target is a local id or a relative path inside the corpus. |

```mermaid
flowchart LR
  file["FLOW-01.md"]
  file --> doc["Document FLOW-01"]
  file --> rows["State rows<br/>from the states table"]
  file --> sat["specifies → REQ-01"]
  file --> uses["uses → CMP-01"]
```

A link section runs from its heading to the next heading of the same or higher level. Link text is for the reader. The target is the edge. A wikilink anywhere else (`[[REQ-01]]`) is a `references` edge. `references` records that a person pointed at another document. It does not satisfy a predicate the schema requires, such as `specifies` or `conformsTo`.

When the envelope and a link section name the same edge, the projection keeps one edge and records both sites. When they disagree, the projection publishes the envelope and records a finding that names the section.

### 1.3 What each class contains

These are the section contracts. A class may add prose headings; those stay prose. The headings below are the ones the projector reads as data.

| Class | Collection | Required structure | Weave |
| --- | --- | --- | --- |
| Client | `clients` | `identity`, `context` | `operatesIn` an industry, `represents` an organization, `holds` policies |
| Industry | `industries` | `domain`, `practices` | named by a client |
| Policy | `policies` | `rule`, `rationale` | `appliesTo` the product, `constrains` requirements, `derivedFrom` evidence |
| Organization | `organizations` | `identity`, `context` | represented by a client |
| Group | `groups` | `identity`, `purpose` | `belongsTo` an organization |
| User | `users` | `identity`, `context` | `belongsTo` an organization, `assumes` a role, `interactsWith` the product |
| Role | `roles` | `responsibility` | `grants` permissions |
| Permission | `permissions` | `grant` | granted by a role |
| Feature | `features` | `behavior` | `supports` an objective |
| Objective | `objectives` | `outcome` | supported by a feature |
| Journey | `journeys` | `path` | named by product intention |
| Interaction | `interactions` | `experience` | `resultsIn` an outcome |
| Preference | `preferences` | `choice` | preferred by a user |
| Outcome | `outcomes` | `result` | produced by an interaction |
| DiscoveryRun | `discovery` | `question`, `findings` (table: `id`, `statement`, `evidence`). Optional `method`. Envelope `kind`: `interview`, `web`, `industry`, `codebase`, `signal` | `derivedFrom` evidence |
| SourceEvidence | `evidence` | `origin`, `excerpt`. Optional `method`. Envelope `kind` names the source | cited by `derivedFrom` |
| Requirement | `requirements` | `behavior`, `acceptance` (table: `id`, `given`, `when`, `then`). Optional `problem` | `derivedFrom` evidence, `realizedBy` operations |
| DesignFlow | `product-design` | `states` (table: `state`, `actor`, `screen`, `action`). Optional `behavior`, `experience` | `specifies` requirements, `uses` components |
| Component | `components`, `registry/components`, `design-system` | `states` (table: `state`, `eligibility`, `renders`). Optional `experience` | `extends` a design-system component, `realizes` a specification or a feature |
| DomainOperation | `domain` | `entity`, `operation`, `effect`. Optional `data` | `allocatedTo` a service, `constrainedBy` decisions |
| Decision | `architecture`, and foundation `decisions` | `decision`, `rationale`, `consequences`. Optional `stack` | `informedBy` flows, `conformsTo` foundation decisions, `governs` specifications |
| Specification | `specifications` | `outcomes` (table: `state`, `result`, `effect`). Optional `interfaces`, `data` | `specifies` requirements, `usesTechnology` installed capabilities |
| Interface | `interfaces` | `contract` | named by a specification or service |
| BuildTask | `work` | `doneWhen`, `order` | `implements` specifications, `dependsOn` tasks |
| Implementation | `implementations` | `path`, `symbol`, `revision`, `sourceSha256` | `implements` components, `observedBy` observations |
| Verification | `verifications` | `procedure`, `result` | `verifies` a requirement or `REQ-01.AC-1` |
| Change | `changes` | `revision`, `summary` | `guidedBy` decisions, `shipsIn` a release |
| Release | `releases` | `build`, `environment`, `changes` table | `emitsTelemetry` observations |
| Observation | `observations` | `measure`, `observation` | `informs` a discovery run |
| Capability | `stack`, and platform `contracts` | `boundary`, `provides` (table: `name`, `guarantee`) | `dependsOn` other capabilities |
| Workflow | `sdlc` | `entry`, `skills`, `tools` | `targets` an operation class |
| Service | `services` | `archetype`, `repository` | `constrainedBy` decisions, `usesTechnology` installed capabilities |
| Agent | `registry/agents` | `job`, `tools`. Optional `outcomes`. Envelope `stage` | `employs` skills, `permits` tools, `maySelect` components |
| Skill | `registry/skills` | `instruction` | `enhances` agents and workflows, `references` skills |
| Tool | `registry/tools` | `contract` | named by `harnessId` |
| Script | `registry/scripts` | `contract` | `permits` tools |
| RegistryWorkflow | `registry/workflows` | `steps` | `employs` skills, `permits` tools |

`product.md` sits at the product root. It is the product document: name, `factoryRelease`, `platformRevision`, `clientId`, and `industryId`. Every other product document is `partOf` that product because of its path. The author does not write `partOf`.

### 1.4 Registry section

The hub keeps a `registry/` section whose folders match the harness registry: `agents`, `skills`, `tools`, `workflows`, and `scripts`. Each band also keeps `components`. Factory and installed-platform bands keep `solutions`. Each file is a hub document. The projector reads the folder and writes the graph the same way it reads `requirements/` or `decisions/`.

The registry is organized in three bands, the same split as the corpora:

| Band | Layer | Path | What it holds |
| --- | --- | --- | --- |
| Factory | `foundation` | `documentation/foundation/{factoryRelease}/registry/` | Foundation components designed for every client |
| Installed | `foundation` | `documentation/foundation/platform/{platformRevision}/registry/` | Foundation components this environment installed |
| Solution | `customer` | `documentation/products/{productId}/registry/` | Components built for the customer to drive that solution |

A factory entry is true for every product pinned to that release. An installed entry is true when this environment listed that solution. A customer entry is true for that product. An environment without Bedrock has no `TOL-BEDROCK-INVOKE`. A customer solution names platform entries with `foundation:` links. Platform documents stay free of product ids.

Those bands are also the query scope. A platform query returns factory and installed entries. A product query returns those pinned platform entries plus that product’s solution entries. A customer entry is queryable only when the call names that product.

That section is the design authority for registry components. A new agent, skill, tool, workflow, script, or component is a Markdown file under the matching `registry/` band. The next generation publishes it. Harness JSON remains the executable copy a run pins. `harnessId` joins the two.

```text
documentation/foundation/2026.12/registry/agents/AGT-RESEARCH.md
documentation/foundation/platform/env-184/registry/tools/TOL-BEDROCK-INVOKE.md
documentation/products/{productId}/registry/skills/SKL-01.md
```

Child ids are `{localId}.{rowId}` from a table's `id` column, or `{localId}.{n}` when the schema has no id column. A test may `verifies` either the requirement or one acceptance row. The row is not a separate file. The projector checks that the parent table contains it.

## 2. Two corpora, one contract

![Two corpora, one contract](visuals/corpora.svg)

```mermaid
flowchart TB
  subgraph factory["Factory release · same bytes in every client"]
    ont["Ontology and workflows"]
    prim["Design-system components"]
    adr["Foundation decisions"]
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
  work -->|usesTechnology| installed
```

The factory release is the same bytes in every client at a given version. The installed-platform set is the slice of that opinionated architecture which this environment's deployment record listed. An environment without EKS does not contain `PLAT-EKS`. A product that `usesTechnology` it fails publication until that capability is installed.

`product.md` pins both:

```yaml
id: {productId}
type: Product
name: {product name}
schemaVersion: "1.0"
factoryRelease: "2026.12"
platformRevision: "env-184"
clientId: CLI-01
industryId: IND-01
```

Links of the form `foundation:ADR-OWNERSHIP` resolve in `factoryRelease`. Links of the form `foundation:PLAT-EKS` resolve in `platformRevision`. Moving a product to a newer factory release is a change to `product.md`, which re-resolves every foundation link and publishes a new generation.

### 2.1 The seam

A product decision is valid when each `conformsTo` target exists in the pinned factory release and the product decision's service archetype appears in that foundation decision's `archetypes` table. A specification or service is valid when each `usesTechnology` or `constrainedBy` foundation target exists in the pinned platform revision.

```yaml
id: ADR-01
type: Decision
name: Apply the foundation ownership rule
status: approved
schemaVersion: "1.0"
archetype: domain-api
informedBy:
  - FLOW-01
conformsTo:
  - foundation:ADR-OWNERSHIP
  - foundation:ADR-DOMAIN-API
governs:
  - SPEC-01
```

```mermaid
flowchart LR
  flow["FLOW-01"] -->|informs| adr["ADR-01<br/>product rule"]
  adr -->|governs| spec["SPEC-01"]
  adr -->|conformsTo| own["ADR-OWNERSHIP<br/>foundation rule"]
  adr -->|conformsTo| api["ADR-DOMAIN-API"]
  op["OP-01"] -->|constrainedBy| adr
```

`ADR-OWNERSHIP` is the foundation rule: a domain API checks the caller against the record owner. `ADR-01` is the product rule that applies that foundation rule to `OP-01`. The coding agent reads both. The foundation document stays free of product ids, so the next client receives the same file.

### 2.2 Four lenses, one operation

![Four lenses on one operation](visuals/four-lenses.svg)

The narrative joins four independently maintained sets on a single domain operation. In the hub those sets are collections, and the join is an edge onto `DomainOperation`.

| Lens | Documents | How it meets the operation |
| --- | --- | --- |
| SDLC registry | `Workflow`, skills and tools in its body | `targets` the operation class |
| Software domain | `Requirement`, `DomainOperation`, `Service` | requirement `realizedBy` the operation; operation `allocatedTo` the service |
| Foundation model | foundation `Decision`, product `Decision` | operation `constrainedBy` the product decision; product decision `conformsTo` the foundation decision |
| Repository graph | `Implementation`, `Verification`, `Change` at a revision | implementation `implements` the component that `realizes` the specification that `specifies` the requirement |

The domain operation is the join. A new product adds documents in these collections and points them at the foundation decisions already in the bucket.

## 3. The document chain

![Document chain](visuals/document-chain.svg)

One product, written as the edges the documents hold. Foundation documents sit in the bottom band. Product documents stay in the stage they were filed. The ids below are the shape of the chain. A product fills them with its own documents.

```mermaid
flowchart TB
  subgraph disc["Discovery"]
    SRC["SRC-01"]
    REQ["REQ-01"]
    AC["REQ-01.AC-1"]
  end
  subgraph des["Product design"]
    FLOW["FLOW-01"]
    CARD["CMP-01"]
  end
  subgraph arc["Architecture"]
    ADR["ADR-01"]
    SPEC["SPEC-01"]
    OP["OP-01"]
  end
  subgraph build["Development"]
    SYM["SYM-01"]
    TEST["TEST-01"]
    CHG["CHG-01"]
  end
  subgraph ship["Release"]
    REL["REL-01"]
    SIG["SIG-01"]
    RUN["RUN-01"]
  end
  subgraph found["Foundation · every client"]
    PRIM["PRIM-STATUS"]
    OWN["ADR-OWNERSHIP"]
    DAPI["ADR-DOMAIN-API"]
  end
  SRC -->|derivedFrom| REQ
  AC -->|partOf| REQ
  FLOW -->|specifies| REQ
  FLOW -->|uses| CARD
  CARD -->|extends| PRIM
  CARD -->|realizes| SPEC
  FLOW -->|informs| ADR
  ADR -->|conformsTo| OWN
  ADR -->|governs| SPEC
  SPEC -->|specifies| REQ
  REQ -->|realizedBy| OP
  OP -->|constrainedBy| ADR
  OP -->|constrainedBy| DAPI
  SYM -->|implements| CARD
  TEST -->|verifies| AC
  CHG -->|guidedBy| ADR
  CHG -->|shipsIn| REL
  REL -->|emitsTelemetry| SIG
  SIG -->|informs| RUN
```

A shorter product uses the same chain with fewer stations. A product that records an architecture decision adds `conformsTo` toward the matching foundation decision. The foundation file is already in the bucket.

The return edge from an observation into the next discovery run is how the narrative closes the loop. The observation cites the release and the measure. The next discovery run `derivedFrom` that observation the same way it cites an interview note.

## 4. Vocabulary

Foundation predicates are a closed list shipped in the factory release (`documentation/foundation/{factoryRelease}/ontology/relations.yaml`). Those names stay immutable. A product may add versioned ontology objects under `documentation/products/{productId}/ontology/` with concepts, subclasses of known classes, predicates, and shapes. Each object version pins the versions it cites. `manifest.yaml` records the current object pins. `extension.yaml` is the composed view with stable names. The projector rejects a predicate that is not on the foundation list or that product object set. Domain words that do not need a new class or verb still belong in the prose and in the `name` field. [ontology.md](ontology.md) is the full object-version contract.

| Predicate | From | To | Read as |
| --- | --- | --- | --- |
| `derivedFrom` | Requirement, Policy, DiscoveryRun | SourceEvidence, Observation | the document came from this source |
| `specifies` | DesignFlow, Specification | Requirement | the flow or specification defines the requirement |
| `uses` | DesignFlow | Component | the flow mounts this component |
| `extends` | Component | Component | product component extends a foundation component |
| `realizedBy` | Requirement | DomainOperation | the operation carries the requirement |
| `informs` | DesignFlow, Observation | Decision, DiscoveryRun | the source is an input to the target |
| `informedBy` | Decision | DesignFlow | authored inverse of `informs` |
| `conformsTo` | Decision | Decision, Policy | product rule applies a foundation rule or a world policy |
| `governs` | Decision | Specification, Component | the decision bounds the design |
| `constrains` | Policy, Decision | Requirement, DomainOperation, Service | the policy or decision constrains the target |
| `constrainedBy` | DomainOperation, Service | Decision, Policy | authored inverse of `constrains` |
| `operatesIn` | Client | Industry | the client operates in this industry |
| `holds` | Client | Policy | the client holds this policy |
| `represents` | Client | Organization | the client represents this organization |
| `belongsTo` | User, Group | Organization | the user or group belongs to this organization |
| `assumes` | User | Role | the user assumes this role |
| `grants` | Role | Permission | the role grants this permission |
| `interactsWith` | User | Product | the user interacts with this product |
| `provides` | Product | Feature, Capability | the product provides this feature |
| `supports` | Feature | Objective | the feature supports this objective |
| `appliesTo` | Policy | Product | the policy applies to this product |
| `realizes` | Component | Specification, Feature | the component realizes the specification or feature |
| `implements` | Implementation, BuildTask | Component, Specification | the implementation or task carries out the design |
| `dependsOn` | BuildTask, Decision, Capability | same class | order or prerequisite |
| `verifies` | Verification | Requirement or a child id | the verification exercises that behavior |
| `guidedBy` | Change | Decision | the change followed the decision |
| `shipsIn` | Change | Release | the change is in this release |
| `emitsTelemetry` | Release | Observation | the release produces this observation |
| `deployedTo` | Release | Capability | the release is deployed on this capability |
| `observedBy` | Implementation | Observation | the observation watches this implementation |
| `allocatedTo` | DomainOperation | Service | the service owns the operation |
| `usesTechnology` | Service, Specification, Component | Capability | the work uses this installed capability |
| `targets` | Workflow | DomainOperation | the factory workflow applies to this operation |
| `partOf` | any product document | Product | structural, from the path |
| `references` | any | any in scope | wikilink outside a predicate section |
| `enhances` | Skill | Agent, Workflow, RegistryWorkflow | the skill attaches instruction to that capability |
| `employs` | Agent, Workflow, RegistryWorkflow | Skill | the agent or workflow loads this skill |
| `maySelect` | Agent | Component | the agent may name this component |
| `permits` | Agent, RegistryWorkflow, Script | Tool, Script | the capability may call this tool or script |

Incoming edges (`specifiedBy`, `implementedBy`, `extendedBy`, and a release's list of changes) are computed when a reader asks for them. The document that owns the decision writes the edge. `FLOW-01` says `specifies REQ-01`. A release lists its changes in a `changes` table; each listed id must have a `shipsIn` edge from that change, and a mismatch is a finding.

`dependsOn` is the one transitive predicate. A reader asking for the task order walks it. Other predicates are one hop and are composed by the reader (`implements`, then `realizes`, then `specifies`).

## 5. Identity and scope

```text
doc:{corpus}:{scope}:{localId}
doc:foundation:2026.12:ADR-OWNERSHIP
doc:product:{productId}:REQ-01
doc:product:{productId}:REQ-01.AC-1
```

`localId` is unique inside a product, and unique inside a foundation release. The full id is what the graph stores, so two products can both have a `REQ-01` and remain distinct. Authors write the short form. The projector expands it.

| Token | Resolves when |
| --- | --- |
| `REQ-01` | A document in the same product has that id. |
| `REQ-01.AC-1` | `REQ-01` has an acceptance row `AC-1`. |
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
| `usesTechnology` names a capability this environment did not install | `conformance.platform` |
| Implementation digest differs from the blob at `revision` | `code.digest` |
| Implementation path is outside the repository bound on the service | `code.path` |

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

| Narrative stage | Documents the stage files | Graph the stage reads | Factory agent |
| --- | --- | --- | --- |
| Ideation and discovery | Clients, industries, policies, organizations, users, roles, features, journeys, interactions, discovery runs, source evidence, approved requirements | `operatesIn`, `holds`, `represents`, `belongsTo`, `assumes`, `interactsWith`, `provides`, `supports`, `appliesTo`, `derivedFrom`, prior observations | `AGT-DISCOVERY` / `factory.discovery` |
| Product design | Flows, components, fixtures in the flow's tables | `specifies`, `uses`, `extends` into the design system | `AGT-DESIGN` / `factory.design` |
| Software architecture | Product decisions, specifications, domain operations | `informedBy`, `conformsTo`, `governs`, `constrainedBy`, `usesTechnology` | `AGT-ARCHITECTURE` / `factory.architecture` |
| Development | Tasks, implementations, verifications, the change at a revision | `implements`, `verifies`, `guidedBy` | later factory agents. Workspace and verify tools are registry components an agent may name |
| Release | Release, environment, observation | `shipsIn`, `emitsTelemetry`, `informs` the next run | later factory agents |

A stage is a closed read and write set. Discovery writes `clients`, `industries`, `policies`, `organizations`, `groups`, `users`, `roles`, `permissions`, `features`, `objectives`, `journeys`, `interactions`, `preferences`, `outcomes`, `discovery`, `evidence`, and `requirements`. Design writes `product-design` and `components`, and reads world collections, requirements, and the design system. Architecture writes `architecture`, `specifications`, `interfaces`, `domain`, and `services`, and reads world collections, foundation decisions, and the installed capabilities. The document service lists those sets at `/v1/products/:id/stages/:stage`. A write that names a stage is refused when the collection is outside that stage's write set.

Agents write these files. They do not write graph edges. The next publication rebuilds the projection from the files they wrote. The product document service is the path agents and other callers use onto the same files. The validator UI is the human check of that service.
