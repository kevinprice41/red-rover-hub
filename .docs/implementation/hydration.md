# Hydration

`npm run hydrate` runs `app/src/server/hydration.ts`. It is a checkout authoring path. It refuses to run when `FOUNDATION_BUCKET` or `PRODUCT_BUCKET` is set.

CLI flags:

| Flag | Mode |
| --- | --- |
| none | apply |
| `--preview` | preview |
| `--status` | status |
| `--watch` | apply on lake changes |

`--watch` watches `LAKE_ROOT` recursively, ignores `.hydration` paths, flushes every 500 ms when dirty, and forces a dirty flag every 30 seconds. Conflicts print to stderr. A one-shot run that records any `conflict` exits 1.

## Ledger

Apply and status use SQLite at `{LAKE_ROOT}/.hydration/sync.sqlite`. Preview uses an in-memory database. The seed lake directory `corpus/.hydration/` is gitignored.

This checkout currently has `corpus/.hydration/catalogs.sqlite` and `blobs/`. Current code opens `sync.sqlite`. `catalogs.sqlite` is leftover from an earlier hydrate and is not read by the current process.

Ledger columns: source, target_kind, scope, target_key, desired_digest, state, applied_digest, output_version, last_error.

## Catalog

Hydration walks `registry/` for `.json` and `.py` files. The catalog digest hashes every such file. JSON descriptors need `id`, `kind`, and `version`. Duplicate `id@version` throws.

Kinds that can become hub pages: skill, agent, workflow, script, tool. Components and other kinds are catalogued and do not map to pages.

## Page mapping

`corpus/registry-pages.json` currently maps one page:

| Field | Value |
| --- | --- |
| ref | `compare_inventory@1.1.0` |
| kind | script |
| product | product-b |
| localId | SCR-02 |
| adoptHash | `sha256:8c0c5015d9b8f0b173d35b7413fd9acb05932702a05274232890cc11b3cd3b91` |

Destination key is `documentation/products/<product>/registry/<kind>s/<localId>.md`. Local ids must match `^[A-Z][A-Z0-9]*-[a-zA-Z0-9-]+$`. Duplicate refs or destinations throw.

## Sync

For each catalog source, hydration records a harness row. If `HARNESS_WORKER_URL` is set, it GETs `{url}/catalog-receipt` with a 3 second timeout and marks the harness row applied when `packageDigest` equals the catalog digest. A failed receipt leaves the previous successful digest unused for this run and records pending.

Unmapped sources record `author-owned` when a matching `harnessId` page already exists, otherwise `mapping-needed`.

For each mapping:

1. Require the descriptor kind and scope to match the mapping.
2. Resolve `references`, `enhances`, `skills`, and `tools` to hub local ids or `foundation:<id>`. Ambiguous or missing resolution is a conflict.
3. Render a generated `<!-- hub-registry ... -->` block.
4. If the page is missing, write a new draft document.
5. If the page exists without a generated block, require `adoptHash` to match the current file hash.
6. If the generated block was edited, conflict.
7. Write through the lake with the previous digest as expected etag, unless preview.

Ontology reference Markdown is rewritten from current product objects. Graph rows record whether the current product projection cites the document hash or ontology object version.

## Preview

Preview opens the lake with snapshots disabled and does not write pages.
