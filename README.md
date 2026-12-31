# Red Rover document hub

Product document service for a Red Rover environment. Documents on the lake are the authority. The service reads and writes those documents. Graph reads go to the semantic gateway when it is configured, and fall back to an in-process weave. The browser UI validates that service.

## Start here

| If you need to… | Open |
| --- | --- |
| Understand the current hub | [.docs/implementation/README.md](.docs/implementation/README.md) |
| Read the HTTP contract | [.docs/implementation/http.md](.docs/implementation/http.md) |
| Run the service locally | [.docs/implementation/local.md](.docs/implementation/local.md) |
| Hydrate a checkout | [.docs/implementation/hydration.md](.docs/implementation/hydration.md) |
| Build, promote, or inspect cluster profiles | [.docs/implementation/deploy.md](.docs/implementation/deploy.md) |

## What lives here

| Path | Contents |
| --- | --- |
| [`.docs/`](.docs/) | Current-state implementation documentation |
| [`app/`](app/) | Product document service, plus a validator UI that calls `/v1` |
| [`corpus/`](corpus/) | Seed lake for local work: factory `2026.12`, platform `env-184`, product-a, product-b |
| [`deploy/`](deploy/) | Container image and Kubernetes manifests |
| [`.github/workflows/`](.github/workflows/) | Checks, image publish, EKS promotion, and catalog dispatch |

The projector, semantic runtime, and semantic gateway live in `red-rover-graph`. Cluster GitOps lives in `red-rover-gitops`. This repository owns the document contract, the product document service, the seed lake, and the executable registry catalog.

## Local

```sh
cd app
npm ci
npm run build
npm start
```

Default listen is `4177`. Default lake is `corpus/`. See [.docs/implementation/local.md](.docs/implementation/local.md) for hydrate, the local graph runner, and checks.
