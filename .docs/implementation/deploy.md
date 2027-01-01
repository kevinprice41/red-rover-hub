# Deploy

This repository owns the image and Kubernetes manifests. Cluster GitOps lives in `red-rover-gitops`. GitOps `platform/instances/hub.yaml` installs Deployment `document-hub` and Service `document-hub` on port 4177. Harness manifests set `DOCUMENT_HUB_URL` to `http://document-hub.foundations.svc:4177`.

## Image

`deploy/docker/Dockerfile`:

- Build stage: Node 22, `npm ci`, `npm run build`
- Runtime: Node 22, production `npm ci`, copies `dist`, `corpus`, and `.docs`
- User 65532
- `PORT=4177`, `LAKE_ROOT=/app/corpus`
- Command `node dist/server/index.js`
- Expose 4177

## Base manifests

Namespace `foundations`.

| Object | Current values |
| --- | --- |
| ServiceAccount | `document-hub` |
| ConfigMap | `environmentId: local`, buckets `REPLACE_WITH_FOUNDATION_DOCS_BUCKET` and `REPLACE_WITH_PRODUCT_DOCS_BUCKET`, `issuerUrl: https://auth.REPLACE_WITH_ENVIRONMENT_DOMAIN/realms/red-rover`, `jwksUrl: http://keycloak.identity.svc:8080/realms/red-rover/protocol/openid-connect/certs`, `rbacUrl: http://rbac.foundations.svc:8080` |
| Deployment | 1 replica, node selector `workload: app`, ServiceAccount `document-hub`, image `red-rover/document-hub:pin-at-release` |
| Service | port 8080, targetPort `http` 4177 |
| Ingress | class `alb-internal`, host `hub.internal.example.invalid`, HTTPS 443, path `/` |

Deployment env: `PORT`, bucket keys from the ConfigMap, `GATEWAY_URL=http://semantic-gateway.foundations.svc:8080`, `PROJECTOR_URL=http://projector.foundations.svc:8080`, `ENVIRONMENT_ID` from the ConfigMap, `REQUIRE_AUTH=true`, `ISSUER_URL` from ConfigMap `issuerUrl`, `JWKS_URL` from ConfigMap `jwksUrl`, `TOKEN_AUDIENCE=document-hub`, `RBAC_URL` from ConfigMap `rbacUrl`. No OTLP env.

Probes: readiness `/readyz`, liveness `/healthz`, both on port `http`. Resources request 100m CPU and 256Mi memory. Root filesystem is read-only. `/tmp` is an emptyDir. Pod labels include `red-rover.io/aws-api: s3`.

## Overlay acme-primary

Sets namespace `foundations`, ConfigMap `environmentId: acme-primary` with the same bucket, issuer, JWKS, and RBAC values as base, image `000000000000.dkr.ecr.us-east-1.amazonaws.com/red-rover/acme/primary/app` digest `sha256:pin-at-release`, Ingress host `hub.internal.acme-primary.example`.

## CI

`ci.yaml` on pull request and push to `main`:

- Node 22: `npm ci`, `typecheck`, `check`, `build`
- Python 3.12: `python3 scripts/check-manifests.py`

`check-manifests.py` parses the six base YAML files, requires `kind:`, rejects a leftover prior-product name, rejects `red-rover.svc`, requires the gateway and projector URLs, requires Deployment env `ISSUER_URL`, `JWKS_URL`, `TOKEN_AUDIENCE`, and `RBAC_URL`, and requires the Dockerfile.

## EKS promotion

`deploy-eks.yaml` on push to `main`, tags `v*`, or workflow dispatch. Default environment `acme-primary`. The job never receives a kubeconfig.

1. Typecheck, check, build
2. Assume `vars.AWS_ROLE_ARN`
3. Build and push `linux/arm64` tag `document-hub-<sha>` to `vars.ECR_REPOSITORY`
4. Scan gate fails on CRITICAL or HIGH findings
5. `scripts/promote-gitops.py` clones `vars.GITOPS_REPOSITORY`, writes `environments/<CLIENT_ID>-<ENVIRONMENT_ID>/products/document-hub`, pins the digest, rewrites the Ingress host to `hub.internal.<client>-<environment>.example`, keeps bucket placeholders, adds `document-hub` to the products kustomization, and opens a PR

The review GitOps products kustomization currently has `resources: []`.

Promote copies base ServiceAccount, Deployment, Service, and Ingress. It writes its own ConfigMap with `environmentId`, `foundationBucket`, and `productBucket`. That ConfigMap omits `issuerUrl`, `jwksUrl`, and `rbacUrl`, while the copied Deployment still reads those keys. It does not copy the overlay kustomization.

## Catalog dispatch

`promote-catalog.yaml` runs on push to `main` when `corpus/registry/**` changes. It dispatches harness `promote.yaml` with environment `<CLIENT_ID>-<ENVIRONMENT_ID>` and `hub_ref` equal to the hub SHA.
