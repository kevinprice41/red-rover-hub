---
id: PLAT-EDGE
type: StackContract
name: Installed edge
status: approved
schemaVersion: "1.0"
dependsOn:
  - PLAT-NETWORK
  - PLAT-IDENTITY
---

# Installed edge

## boundary

Public DNS, the environment certificate, and the request path that terminates TLS before traffic reaches a product listener. The load balancer itself is created from cluster ingress after GitOps is on.

## provides

| name | guarantee |
| --- | --- |
| dns | The application hostname resolves for this environment. |
| tls | HTTPS uses the environment certificate. |
| auth-host | When identity is on, the sign-in hostname is on the same certificate. |

## dependsOn

- [PLAT-NETWORK · Installed network](PLAT-NETWORK.md)
- [PLAT-IDENTITY · Installed identity](PLAT-IDENTITY.md)
