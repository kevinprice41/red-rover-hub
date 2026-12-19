---
id: PLAT-BEDROCK
type: StackContract
name: Installed Bedrock
status: approved
schemaVersion: "1.0"
dependsOn:
  - PLAT-NETWORK
  - PLAT-EKS
  - PLAT-IDENTITY
---

# Installed Bedrock

## boundary

Private Bedrock runtime and control-plane endpoints, the gateway role, and the inference profiles this environment listed. Product agents call the gateway. They do not call Bedrock with long-lived keys.

## provides

| name | guarantee |
| --- | --- |
| private-runtime | Invoke traffic stays on the VPC endpoints. |
| profiles | Each listed model is invoked through an application inference profile. |
| guardrail | The environment guardrail applies on the gateway path. |

## dependsOn

- [PLAT-NETWORK · Installed network](PLAT-NETWORK.md)
- [PLAT-EKS · Installed EKS](PLAT-EKS.md)
- [PLAT-IDENTITY · Installed identity](PLAT-IDENTITY.md)
