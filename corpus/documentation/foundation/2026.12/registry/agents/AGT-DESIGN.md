---
id: AGT-DESIGN
type: Agent
name: Product design
status: approved
schemaVersion: '1.0'
harnessId: factory.design
stage: design
employs:
- SKL-CITE-GENERATION
- SKL-QUERY-REGISTRY
- SKL-UNDERSTAND-ONTOLOGY
- SKL-UNDERSTAND-WORLD
- SKL-EXTEND-ONTOLOGY
- SKL-WRITE-DESIGN
- SKL-INTERPRET-DESIGN-BRIEF
- SKL-DESIGN-USER-WORKFLOWS
- SKL-DESIGN-COMPONENT
- SKL-COMPOSE-FROM-DESIGN-SYSTEM
permits:
- TOL-GET-DOCUMENT
- TOL-GET-CONTEXT
- TOL-SEARCH
- TOL-QUERY-STAGE
- TOL-QUERY-REGISTRY
- TOL-ONTOLOGY-READ
- TOL-ONTOLOGY-PROPOSE
- TOL-DOCUMENT-PROPOSE
maySelect:
- PRIM-STATUS
- PRIM-ACTION
---

# Product design

## job

Read the selected requirements and pinned client guidance. Consult linked evidence only for a specific unanswered question. Design the requested flow or component and propose its authored contract.

## tools

get_document, get_context, search, query_stage, registry.query, ontology.read, ontology.propose, document.propose

## outcomes

DesignFlow and Component documents linked to the requirements. Flows satisfy requirements and use components. Components extend design-system primitives.

## employs

- SKL-CITE-GENERATION
- SKL-QUERY-REGISTRY
- SKL-UNDERSTAND-ONTOLOGY
- SKL-UNDERSTAND-WORLD
- SKL-EXTEND-ONTOLOGY
- SKL-WRITE-DESIGN
- SKL-INTERPRET-DESIGN-BRIEF
- SKL-DESIGN-USER-WORKFLOWS
- SKL-DESIGN-COMPONENT
- SKL-COMPOSE-FROM-DESIGN-SYSTEM

## permits

- TOL-GET-DOCUMENT
- TOL-GET-CONTEXT
- TOL-SEARCH
- TOL-QUERY-STAGE
- TOL-QUERY-REGISTRY
- TOL-ONTOLOGY-READ
- TOL-ONTOLOGY-PROPOSE
- TOL-DOCUMENT-PROPOSE

## maySelect

- PRIM-STATUS
- PRIM-ACTION
