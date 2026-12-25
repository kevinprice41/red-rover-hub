# Documentation lake

Two corpora share one document contract. Foundation documents are the same bytes in every client. Product documents pin a factory release and a platform revision in `product.md`.

| Corpus | Scope | Index |
| --- | --- | --- |
| Foundation | Factory `2026.12` | [foundation/2026.12/](foundation/2026.12/README.md) |
| Foundation | Platform `env-184` | [foundation/platform/env-184/](foundation/platform/env-184/README.md) |
| Product | `product-a` | [products/product-a/](products/product-a/README.md) |
| Product | `product-b` | [products/product-b/](products/product-b/README.md) |

A product link into the foundation uses `foundation:ADR-OWNERSHIP` or `foundation:PLAT-EKS`. Foundation documents do not carry product ids.
