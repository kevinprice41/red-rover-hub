---
id: AGT-RESEARCH
type: Agent
name: Research agent
status: approved
schemaVersion: '1.0'
harnessId: research.agent
stage: discovery
employs:
- SKL-CITE-GENERATION
- SKL-QUERY-REGISTRY
permits:
- TOL-GET-CONTEXT
- TOL-QUERY-REGISTRY
maySelect:
- PRIM-STATUS
---

# Research agent

## job

Cite sources for a discovery question and name the registry entries the next step may use.

## tools

get_context, registry.query, document.propose

## employs

- SKL-CITE-GENERATION
- SKL-QUERY-REGISTRY

## permits

- TOL-GET-CONTEXT
- TOL-QUERY-REGISTRY

## maySelect

- PRIM-STATUS
