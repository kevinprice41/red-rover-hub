# Local

The server does not load `.env`. Export the values from `app/.env.example` or rely on defaults. Default `REQUIRE_AUTH` is false, so the process treats the caller as `local` with grant `rr` and full actions.

## Source process

From `app/`:

```sh
npm ci
npm run build
npm start
```

Default listen is `4177`. Default lake is `<repo>/corpus`. Health is `GET /healthz`. Status is `GET /v1/status`.

Dev:

```sh
npm run dev
```

That starts hydrate `--watch`, `tsx watch` on the server, and Vite on `5177`. Vite proxies `/api`, `/v1`, `/healthz`, and `/readyz` to `4177`.

## Hydrate

```sh
npm run hydrate
npm run hydrate -- --preview
npm run hydrate -- --status
npm run hydrate -- --watch
```

Hydration refuses S3. It writes `corpus/.hydration/sync.sqlite`.

## Local graph

From the repository root, with sibling `red-rover-graph` present:

```sh
python3 scripts/local-graph.py
```

The runner projects the hub corpus and serves the gateway on 8080 and the projector on 8082 from one memory store. Then start the hub with:

```sh
GATEWAY_URL=http://127.0.0.1:8080
PROJECTOR_URL=http://127.0.0.1:8082
```

Without those URLs, graph reads use the draft weave and projection requests return `requested: false`.

To require auth locally, set `REQUIRE_AUTH=true`, `ISSUER_URL`, and optionally `JWKS_URL`, `TOKEN_AUDIENCE`, and `RBAC_URL`. The validator UI sends `Authorization` only when `sessionStorage` key `rr.token` is set.

## Checks

From `app/`:

```sh
npm run typecheck
npm run check
npm run build
```

From the repository root:

```sh
python3 scripts/check-manifests.py
```

`npm run check` writes product-a ontology object `RecordOwner` with `note: self-check`. The current seed already stores version 2 of that object, so a repeat check keeps version 2.

## Current local lake

This checkout has gitignored projections for foundation `2026.12`, platform `env-184`, `store-pickup`, and `intake-recovery`. Seed products `product-a` and `product-b` have no current projection pointer.
