# Layout

```text
red-rover-hub/
  README.md
  .gitignore
  .docs/
  .github/workflows/
    ci.yaml
    deploy-eks.yaml
    promote-catalog.yaml
  app/
  corpus/
  deploy/
  scripts/
```

## Root files

| Path | Role |
| --- | --- |
| `README.md` | Entry point |
| `.gitignore` | Node artifacts, env files, `app/dist`, `corpus/documentation/projections/`, `corpus/.hydration/`, overlay `secrets.env` |

## Application

| Path | Role |
| --- | --- |
| `app/package.json` | `@red-rover/document-hub`. Scripts: hydrate, dev, start, build, check, typecheck |
| `app/.env.example` | Local port, lake root, optional gateway and projector URLs |
| `app/vite.config.ts` | UI build to `dist/web`. Dev server 5177 proxies `/api`, `/v1`, `/healthz`, `/readyz` to 4177 |
| `app/tsconfig.json` | Web and shared typecheck |
| `app/tsconfig.server.json` | Server emit to `dist` |
| `app/index.html` | Validator shell |
| `app/src/server/index.ts` | Process entry, health, `/v1`, docs routes, static UI |
| `app/src/server/config.ts` | Settings |
| `app/src/server/auth.ts` | JWKS verify, RBAC access load, label authorize, product scope |
| `app/src/server/labels.ts` | Default document labels and frontmatter union |
| `app/src/server/service.ts` | `/v1` routes |
| `app/src/server/lake.ts` | Filesystem and S3 lakes |
| `app/src/server/identity.ts` | Path grammar |
| `app/src/server/parse.ts` | Document parse and `applyLink` |
| `app/src/server/weave.ts` | Load, pin, weave, coverage, draft search |
| `app/src/server/ontology.ts` | Ontology read and product writes |
| `app/src/server/graph.ts` | Gateway client and draft fallback |
| `app/src/server/updates.ts` | Update plan |
| `app/src/server/hydration.ts` | Checkout hydrate CLI |
| `app/src/server/telemetry.ts` | OTLP traces |
| `app/src/server/self-check.ts` | In-process check suite |
| `app/src/shared/model.ts` | Predicates, collections, types |
| `app/src/shared/stages.ts` | Stage contracts |
| `app/src/web/App.tsx` | Validator pages |
| `app/src/web/GraphView.tsx` | Product graph drawing |
| `app/src/web/api.ts` | Browser `/v1` client |
| `app/src/web/main.tsx` | React mount |
| `app/src/web/styles.css` | Validator styles |

## Corpus, deploy, scripts, workflows

| Path | Role |
| --- | --- |
| `corpus/` | Seed lake and executable registry |
| `deploy/docker/Dockerfile` | Node 22 image, user 65532, copies corpus and `.docs` |
| `deploy/kustomize/base/` | ServiceAccount, ConfigMap, Deployment, Service, Ingress |
| `deploy/kustomize/overlays/acme-primary/` | Environment overlay: ECR image pin and Ingress host |
| `scripts/check-manifests.py` | Parse base manifests, reject leftover names and `red-rover.svc`, require gateway and projector URLs, require `ISSUER_URL`, `JWKS_URL`, `TOKEN_AUDIENCE`, and `RBAC_URL` |
| `scripts/promote-gitops.py` | Write GitOps product overlay and open a PR |
| `scripts/local-graph.py` | Project the hub corpus and serve gateway plus projector from one memory store |
| `.github/workflows/ci.yaml` | Typecheck, check, build, manifest parse |
| `.github/workflows/deploy-eks.yaml` | Test, push image, scan gate, GitOps PR |
| `.github/workflows/promote-catalog.yaml` | Dispatch harness promote when `corpus/registry/**` changes on `main` |

## Package dependencies

Runtime: AWS S3 client, Hono, Node server adapter, jose, OpenTelemetry, React, yaml.

Dev: TypeScript, Vite, tsx, concurrently, React types.
