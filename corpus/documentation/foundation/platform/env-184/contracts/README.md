# Installed platform contracts

Contracts this environment wrote. A product `usesTechnology` link resolves here through the platform revision pinned in `product.md`.

| Id | Name | Depends on |
| --- | --- | --- |
| [PLAT-NETWORK](PLAT-NETWORK.md) | Installed network | — |
| [PLAT-DOCUMENT-STORE](PLAT-DOCUMENT-STORE.md) | Installed document store | PLAT-NETWORK |
| [PLAT-IDENTITY](PLAT-IDENTITY.md) | Installed identity | PLAT-NETWORK |
| [PLAT-EDGE](PLAT-EDGE.md) | Installed edge | PLAT-NETWORK, PLAT-IDENTITY |
| [PLAT-EKS](PLAT-EKS.md) | Installed EKS | PLAT-NETWORK |
| [PLAT-BEDROCK](PLAT-BEDROCK.md) | Installed Bedrock | PLAT-NETWORK, PLAT-EKS, PLAT-IDENTITY |
| [PLAT-CLICKHOUSE](PLAT-CLICKHOUSE.md) | Installed ClickHouse | PLAT-NETWORK, PLAT-EKS |
| [PLAT-RBAC](PLAT-RBAC.md) | Installed RBAC | PLAT-IDENTITY, PLAT-CLICKHOUSE |
