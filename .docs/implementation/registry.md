# Registry

`corpus/registry/` holds the executable catalog: JSON descriptors plus Python script sources. The harness registry loader reads this tree when `REGISTRY_DIR` points at it. Default harness path is `../red-rover-hub/corpus/registry`.

## Layout

Current kind directories:

- `agents/`
- `codemode/`
- `contracts/`
- `libraries/`
- `scripts/`
- `skills/`
- `steps/`
- `tools/`
- `workflows/`

Each descriptor has an id, kind, and version. Script descriptors point at a Python source. `compare_inventory@1.1.0` is scoped to product-b and points at `scripts/compare_inventory.py`.

## Page mapping

`corpus/registry-pages.json` maps catalog scripts onto product documents for hydration. The current mapping is one entry: `compare_inventory@1.1.0` to product-b `SCR-02`, with an adopt hash.

## Promotion

A push to `main` that changes `corpus/registry/**` runs `promote-catalog.yaml`. That workflow dispatches the harness `promote.yaml` workflow with `environment` from `CLIENT_ID` and `ENVIRONMENT_ID`, and `hub_ref` set to the hub commit.

## Hub reads

The document service does not load registry JSON as hub documents. Registry Markdown pages under foundation and product `registry/` collections are hub documents. Executable JSON is catalog data. Hydration is the path that turns a mapped descriptor into a product registry page.
