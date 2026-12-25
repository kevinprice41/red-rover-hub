# Red Rover document hub

[Hydrate a Hub checkout and inspect sync status](.docs/operations/local.md#keep-a-hub-checkout-in-sync).

Official repository for the Red Rover document hub: the design of the versioned document store, the product document service that reads and writes that store, and the graph reads that keep product knowledge aligned with [red-rover-graph](https://github.com/kevinprice41/red-rover-graph).

Documents on the lake are the authority. Their structure is the weave. The graph a reader walks is a projection of those documents. The service never writes a graph edge. A caller who wants a new `specifies` link writes the flow document. The projector rebuilds the generation. The browser UI validates the service.

![Document hub layers](.docs/visuals/layers.svg)

## Start here

| If you need to… | Open |
| --- | --- |
| Understand the hub | [.docs/README.md](.docs/README.md) |
| See the drawings | [.docs/visuals/README.md](.docs/visuals/README.md) |
| Read the document contract | [.docs/design.md](.docs/design.md) |
| Read the ontology contract | [.docs/ontology.md](.docs/ontology.md) |
| Run the service locally | [.docs/operations/local.md](.docs/operations/local.md) |
| Deploy to EKS | [.docs/operations/deploy.md](.docs/operations/deploy.md) |

## What lives here

| Path | Contents |
| --- | --- |
| [`.docs/`](.docs/) | Expanded design, drawings, and operator notes |
| [`app/`](app/) | Product document service, plus a validator UI that calls `/v1` |
| [`corpus/`](corpus/) | Seed lake for local work: factory `2026.12`, platform `env-184`, product-a, product-b |
| [`deploy/`](deploy/) | Container image and Kubernetes manifests |
| [`.github/workflows/`](.github/workflows/) | Checks, image publish, and EKS promotion |

The projector, semantic runtime, and semantic gateway live in `red-rover-graph`. Cluster GitOps lives in `red-rover-gitops`. This repository owns the document contract and the product document service. The validator UI is how a person checks that service.
