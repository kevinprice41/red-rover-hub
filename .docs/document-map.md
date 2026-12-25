# Document map

```mermaid
flowchart TB
  readme["README"] --> arch["architecture"]
  readme --> design["design"]
  design --> lake["lake"]
  design --> ontology["ontology"]
  design --> graph["graph"]
  arch --> app["application"]
  graph --> app
  app --> updates["knowledge-updates"]
  lake --> local["operations/local"]
  app --> deploy["operations/deploy"]
```

| Document | Depends on | Used by |
| --- | --- | --- |
| [architecture.md](architecture.md) | design, lake, graph | application, deploy |
| [design.md](design.md) | narrative lifecycle | lake, graph, corpus |
| [lake.md](lake.md) | design path grammar | service writes, projector |
| [ontology.md](ontology.md) | lake ontology prefixes | graph load, harness reads and writes, admin Ontology |
| [graph.md](graph.md) | design vocabulary | service reads |
| [application.md](application.md) | lake writes, gateway tools | local, deploy |
| [knowledge-updates.md](knowledge-updates.md) | coverage and findings | `/v1/products/:id/updates` |
| [visuals/](visuals/README.md) | the documents above | every design page |

Implementation:

| Path | Role |
| --- | --- |
| `app/` | Product document service and validator UI |
| `corpus/` | Seed lake matching the path grammar |
| `deploy/` | Image and Kubernetes manifests |
| `.github/workflows/` | Checks and EKS promotion |
