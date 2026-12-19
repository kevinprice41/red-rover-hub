---
id: STACK-CONTROL-PLANE
type: StackContract
name: Control plane
status: approved
schemaVersion: "1.0"
---

# Control plane

## boundary

Identity, GitOps, cluster administration, and the install record for one environment. Product workloads do not live here.

## provides

| name | guarantee |
| --- | --- |
| identity | Every public caller is an authenticated principal before a product API sees the request. |
| gitops | Cluster desired state is applied from the environment repository, not from a laptop. |
| install-record | The environment lists the solutions it installed. A missing solution is absent, not implied. |
