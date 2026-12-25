# Run the product document service locally

The seed lake is `corpus/`. The service listens on `4177`. The validator UI is a Vite app on `5177` that proxies `/v1` to the service.

```bash
cd app
npm install
npm run dev
```

Call the service directly:

```bash
curl -s http://127.0.0.1:4177/v1/status
curl -s http://127.0.0.1:4177/v1/products/product-a/coverage
curl -s http://127.0.0.1:4177/v1/products/product-a/updates
```

Open `http://127.0.0.1:5177` to validate the same routes in the browser.

| Variable | Local default |
| --- | --- |
| `LAKE_ROOT` | `../corpus` when started from `app/` |
| `GATEWAY_URL` | unset. Graph routes use the draft weave |
| `PROJECTOR_URL` | unset. Projection requests report that no projector is configured |
| `REQUIRE_AUTH` | false |

## Live graph against the hub corpus

The graph CLI starts the projector and the gateway as separate processes. Local memory stores are not shared across those processes. Use the hub runner so one store holds the projection the gateway reads.

```bash
# once, in red-rover-graph
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"

# from red-rover-hub
../red-rover-graph/.venv/bin/python scripts/local-graph.py
```

The runner projects `corpus/`, serves the gateway on `8080`, and serves `/project` on `8082`. Then start the service with:

```bash
export GATEWAY_URL=http://127.0.0.1:8080
export PROJECTOR_URL=http://127.0.0.1:8082
cd app
npm run dev
```

`GET /v1/status` should report `gateway: true`. Coverage, neighborhood, and validation then come from the published generation. A write still stores Markdown. The projector writes the edge.

Checks:

```bash
cd app
npm run check
npm run typecheck
npm run build
```

`npm run check` parses the seed corpus, calls `/v1`, and confirms that foundation and projection writes are rejected. It also writes a product ontology object and confirms that the object version increments while cited object versions stay pinned.

## Keep a Hub checkout in sync

Use the same `LAKE_ROOT` for the Hub and local graph runner. Use Node 22.13 or newer for the SQLite ledger. `npm run dev` starts the checkout watcher alongside the API and web app. To inspect or run it independently from `app/`:

```bash
npm run hydrate -- --preview
npm run hydrate
npm run hydrate -- --status
npm run hydrate -- --watch
```

Preview computes proposed destinations and coverage. Apply writes the pages and reconciles the SQLite table at `$LAKE_ROOT/.hydration/sync.sqlite`. Status reads the last completed inventory. Watch coalesces filesystem notifications and reconciles periodically, including after missed events. Run one authoring watcher per checkout. The graph's filesystem watcher runs in the projector or the shared-memory runner. A disconnected projector leaves graph rows pending until it publishes.

To add a product registry page, put the versioned executable descriptor under `registry/` and add a mapping to `registry-pages.json`. For example, a Product B skill with ID `returns-review` and version `1` can use:

```json
{"ref":"returns-review@1","kind":"skill","product":"product-b","localId":"SKL-RETURNS-REVIEW"}
```

Preview should name `documentation/products/product-b/registry/skills/SKL-RETURNS-REVIEW.md`. References must resolve to one visible Hub ID. New pages start in draft. An existing page requires an explicit adoption hash of its reviewed bytes. The Product B script mapping shows how to append an executable section to an authored contract. Edit prose outside the generated block. A changed block checksum records a conflict for review. To publish changed executable behavior, create a new version and update the mapping. Retire a previously published page through its normal document lifecycle.

For a product ontology change, submit the object through `PUT /v1/ontology`. The Hub validates the composed object set, writes the version snapshot and updates the manifest. The readable page lives under `ontology/reference/{kind}/{name}.md`. The watcher also generates missing references from existing pins. A direct edit of an immutable snapshot or the composed extension is outside the authoring contract.

To collect execution evidence, set `HARNESS_WORKER_URL` to the worker or the local all-in-one process, for example `http://127.0.0.1:8083`. Run the local harness on that port when the graph uses 8080. The ledger marks a catalog applied only after the returned package digest matches the checkout. An unavailable worker leaves the target pending.

| Ledger state | Operator action |
| --- | --- |
| applied | Inspect the output version or published generation. |
| pending | Check the projector or the worker receipt, then reconcile again. |
| held | Read the scoped projection's held findings and correct the owning document. |
| conflict | Review the source reference, mapping or generated-section diff. Reapply after resolving it. |
| author-owned / mapping-needed | Keep the human page or explicitly map the desired public version. |
| retired | The source-to-target relationship disappeared from the inventory. Historical output evidence remains available. |

The SQLite ledger describes this checkout. Deployed lake writes use the Hub API and change queue. The bulk seed script is an environment bootstrap operation. Keep local blob history and worker catalog history for as long as older citations or waiting runs need them.
