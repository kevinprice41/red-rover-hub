# Document hub

[Hydrate a Hub checkout and inspect sync status](operations/local.md#keep-a-hub-checkout-in-sync).

The document hub is how a Red Rover environment keeps product knowledge and the opinionated platform knowledge that ships with every client. Both live as the same kind of document on the data lake. The links are written into the documents. The [semantic knowledge engine](https://github.com/kevinprice41/red-rover-graph) projects those documents into records, a typed graph, and a search index.

The product document service in this repository is the application interface on that store. Agents and other cluster callers open documents at the version a generation cited, walk the graph through the semantic gateway, and turn coverage gaps into document edits. The browser UI validates that service.

![Document hub layers](visuals/layers.svg)

```mermaid
flowchart LR
  callers["Agents and cluster callers"] --> service["Product document service"]
  service --> lake["Versioned documents"]
  lake --> projector["Projector"]
  projector --> records["Records"]
  projector --> edges["Typed edges"]
  projector --> search["Chunks"]
  service --> gateway["Semantic gateway"]
  gateway --> records
  gateway --> edges
  gateway --> lake
```

## Read in this order

| Document | What it settles |
| --- | --- |
| [architecture.md](architecture.md) | Where the hub sits among the lake, the graph engine, and the cluster |
| [design.md](design.md) | Document shape, two corpora, lifecycle, the registry section, and the seam where a product decision binds to a platform decision |
| [lake.md](lake.md) | Bucket, prefix, object anatomy, versions, and who may write |
| [ontology.md](ontology.md) | Foundation ontology, product object versions, citations, composition, and generation pins |
| [graph.md](graph.md) | How a published generation becomes records and a ClickHouse graph, and how readers walk it |
| [application.md](application.md) | The product document service: callers, `/v1` contract, write rules, and graph alignment |
| [knowledge-updates.md](knowledge-updates.md) | How findings become document edits, and what the service refuses to write |
| [operations/local.md](operations/local.md) | Run the service and the validator against the seed corpus |
| [operations/deploy.md](operations/deploy.md) | Image, GitHub Actions, and EKS promotion |

The factory story this model follows is the Red Rover design narrative: discovery, product design, software architecture, development, release, and the knowledge graph that joins them. The store it sits on is the tenant document store in `red-rover-platform`.

## Authority

| Store | Holds | Written by |
| --- | --- | --- |
| Document lake | Hub files, generations, `current.json` | Platform publisher, platform install, product document service, projection worker |
| ClickHouse `loom` | Records, asserted edges, prose chunks | Projector in `red-rover-graph` |
| ClickHouse `knowledge` | Derived findings and observations | Semantic runtime in `red-rover-graph` |

An asserted edge exists because a hub document says so. A derived finding exists because the runtime inferred or reconciled it. The service returns both and keeps them distinguishable.
