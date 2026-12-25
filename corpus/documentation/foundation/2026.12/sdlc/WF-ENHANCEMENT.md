---
id: WF-ENHANCEMENT
type: Workflow
name: Enhancement workflow
status: approved
schemaVersion: '1.0'
---

# Enhancement workflow

## entry

Start when an approved requirement names a domain operation that already exists, or when a production signal asks for a change to that operation. The run reads the requirement, the flow, the product decision, the specification, and the current code symbol before anyone edits.

## skills

The agent gathers the operation, the decisions that constrain it, and the callers of the current symbol. It proposes document edits. It does not write a graph edge. A human or a later approval step accepts the document versions.

## tools

Read-only knowledge queries, the document store for the product prefix, and the repository at the revision the code symbol names. Cluster credentials stay out of the run.

## note

This workflow targets the DomainOperation class. A product binds a concrete operation when it adopts the workflow. The factory file names the class only, so the same bytes ship to every client.
