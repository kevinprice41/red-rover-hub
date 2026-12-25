# Deploy the product document service to EKS

GitHub Actions builds the image. Git records the digest. Flux applies that record. The Kubernetes API stays private. A hosted runner never receives a kubeconfig.

![Promotion path](../visuals/deploy.svg)

## Workflows

| Workflow | When | Does |
| --- | --- | --- |
| [`ci.yaml`](../../.github/workflows/ci.yaml) | Pull request and `main` | Typecheck, corpus check, production build, manifest parse |
| [`deploy-eks.yaml`](../../.github/workflows/deploy-eks.yaml) | Push to `main`, version tag, or manual dispatch | Assume the environment publisher role, build `linux/arm64`, push the digest, open a GitOps pull request |

## Image contract

Node groups are Graviton. The workflow fails when the image has no `linux/arm64` digest. The tenant repository is `red-rover/<client>/<environment>/app`. The tag is `document-hub-<git-sha>`. Git pins the digest.

## GitHub Environment

The example environment is `acme-primary`. The job reads:

| Name | Kind | Example |
| --- | --- | --- |
| `AWS_REGION` | variable | `us-east-1` |
| `AWS_ROLE_ARN` | variable | publisher role `RedRoverGitHubImage-<client>-<environment>` |
| `ECR_REPOSITORY` | variable | `red-rover/acme/primary/app` |
| `GITOPS_REPOSITORY` | variable | `kevinprice41/red-rover-gitops` |
| `CLIENT_ID` | variable | `acme` |
| `ENVIRONMENT_ID` | variable | `primary` |
| `GITOPS_TOKEN` | secret | token that can open a pull request on the GitOps repository |

Long-lived AWS keys stay out of GitHub secrets. The workflow uses OIDC.

## Cluster objects

Manifests in [`deploy/kustomize`](../../deploy/kustomize/) declare the Deployment, Service, ServiceAccount, and internal Ingress. The promotion pull request copies the rendered overlay into `environments/<id>/products/document-hub/` and pins the digest.

Pod Identity association `RedRoverDocumentHub-<client>-<environment>` is CloudFormation, on service account `document-hub` in namespace `apps`. The service needs read on both document prefixes, write on the product prefix, and read on `documentation/projections/`.

Gateway and projector URLs are cluster DNS in namespace `knowledge`: `semantic-gateway.knowledge.svc:8080` and `projector.knowledge.svc:8080`. The product document service stays in namespace `apps`.

## Rollback

Rollback is a revert of the digest commit. Flux applies the previous image. Document versions already written to the lake stay in the lake.

## Executable catalog promotion

A push to `main` touching `corpus/registry/**` runs `promote-catalog.yaml`. Configure the Hub environment secret `HARNESS_DISPATCH_TOKEN` with Actions write access on the harness repository. The workflow dispatches harness promotion with the Hub commit. The harness promotion workflow supporting `hub_ref` must already be present on its default branch. An edit confined to a Markdown page leaves the harness release path idle. The deployed worker's `GET /catalog-receipt` supplies rollout evidence.

The checkout ledger and renderer run in the authoring environment. Publishing a generated product page into a deployed lake uses the normal authorized Hub product write path. Foundation and installed revisions remain publisher-owned. The source checkout and live product lake have separate lifecycles.
