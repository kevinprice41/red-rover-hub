---
id: PLAT-NETWORK
type: StackContract
name: Installed network
status: approved
schemaVersion: "1.0"
---

# Installed network

## boundary

The environment VPC, its application, endpoint, data, and edge tiers, and the private routes those tiers use. This revision installed `network`.

## provides

| name | guarantee |
| --- | --- |
| vpc | One primary network with private application and data tiers. |
| endpoints | Interface endpoints for the AWS APIs this environment listed. |
| dns-internal | Private names resolve inside the environment. |
