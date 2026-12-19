---
id: PLAT-IDENTITY
type: StackContract
name: Installed identity
status: approved
schemaVersion: "1.0"
dependsOn:
  - PLAT-NETWORK
---

# Installed identity

## boundary

Application sign-in, token issue, and the caller principal a product API receives. Workload identity on the cluster is a separate contract.

## provides

| name | guarantee |
| --- | --- |
| sign-in | A person authenticates before a public product path runs. |
| principal | The API receives a stable caller id from the session, not from the request body. |
| secrets | Identity client secrets stay in the environment secret store. |

## dependsOn

- [PLAT-NETWORK · Installed network](PLAT-NETWORK.md)
