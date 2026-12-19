---
id: PLAT-DOCUMENT-STORE
type: StackContract
name: Installed document store
status: approved
schemaVersion: "1.0"
dependsOn:
  - PLAT-NETWORK
---

# Installed document store

## boundary

The versioned lake for hub documents, product objects, and projection pointers in this environment. Writers are the platform publisher, platform install, the product document service, and the projection worker.

## provides

| name | guarantee |
| --- | --- |
| versions | A generation cites a version id. A later put does not erase the cited bytes. |
| prefixes | Foundation and product prefixes stay separate. |
| encryption | Objects use the environment key. |

## dependsOn

- [PLAT-NETWORK · Installed network](PLAT-NETWORK.md)
