# Corpus

Default `LAKE_ROOT` is `corpus/`. The image copies this tree to `/app/corpus`. Cluster processes with buckets set read S3 instead.

## Layout

```text
corpus/
  README.md
  registry-pages.json
  registry/
  documentation/
    foundation/2026.12/
    foundation/platform/env-184/
    products/product-a/
    products/product-b/
    clients/CLI-01/
    clients/CLI-02/
    industries/IND-01/
    industries/IND-02/
    projections/          # gitignored; present on this checkout
  .hydration/             # gitignored
```

## Pins

`product-a/product.md` pins factory `2026.12`, platform `env-184`, client `CLI-01`, industry `IND-01`, design system `DS-01`. Name is Product A.

`product-b/product.md` pins factory `2026.12`, platform `env-184`, client `CLI-02`, industry `IND-02`, and does not pin a design system. Name is Product B.

## Seed documents

`loadDocuments` currently returns 142 documents. That set is foundation and product Markdown that `parseKey` accepts, plus the virtual product-a design-system alias. `documentation/clients/CLI-01/design-system/DS-01.md` is the alias source. `documentation/products/product-a/ontology/reference/concepts/RecordOwner.md` is not a hub document.

Product-a has a complete chain from evidence through release, including world documents and registry agents, skills, tools, and workflows. Product-b is smaller and includes registry component `CMP-02` and script `SCR-02`.

Foundation `2026.12` holds decisions, design-system primitives, SDLC workflows, stack capabilities, registry pages, and ontology files. Access pages in that seed are `ADR-CLAIMS-ACCESS`, `STACK-ACCESS-MGMT`, and `WF-ACCESS`. Platform `env-184` holds contracts, including `PLAT-RBAC`, and installed registry skills and tools.

## Clients and industries

CLI-01 holds design system `DS-01` and ontology objects `CLI01Term` and `RecordOwnerUser`. CLI-02 holds ontology objects `CLI02Term` and `CancelOwnerUser` and has no design-system directory. IND-01 holds `IND01Practice`. IND-02 holds `IND02Practice`.

## Local projections

This checkout currently has gitignored projections at generation 4 for:

- foundation `2026.12`
- platform `env-184`
- products `store-pickup` and `intake-recovery`

There is no `documentation/projections/product/product-a/current.json` or `product-b` pointer. Cited-generation reads for the seed products stay inactive until a projector writes those pointers. `store-pickup` and `intake-recovery` are not product directories in this seed lake.

## Hydration state

`corpus/.hydration/` currently contains `blobs/` and `catalogs.sqlite`. Current hydrate code writes `sync.sqlite`.

## Ontology seed

Product-a ontology currently includes `RecordOwner` version 2 with `note: self-check`, `OwnedRequirement` version 1, and `ownedBy` version 1.
