---
id: PLAT-EKS
type: StackContract
name: Installed EKS
status: approved
schemaVersion: "1.0"
dependsOn:
  - PLAT-NETWORK
---

# Installed EKS

## boundary

The private cluster for this environment: control plane, node groups, Pod Identity, and the namespaces product services deploy into. The Kubernetes API is private.

## provides

| name | guarantee |
| --- | --- |
| api | Private Kubernetes API. |
| workloads | Product Deployments run on the workload node group. |
| pod-identity | A service account assumes only its named role. |

## dependsOn

- [PLAT-NETWORK · Installed network](PLAT-NETWORK.md)
