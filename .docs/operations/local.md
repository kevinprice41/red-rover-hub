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
