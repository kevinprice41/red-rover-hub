---
id: SKL-WRITE-DESIGN
type: Skill
name: Write product design
status: approved
schemaVersion: '1.0'
harnessId: write-design
version: '2'
enhances:
- AGT-DESIGN
- WFL-DESIGN
references:
- SKL-CITE-GENERATION
- SKL-QUERY-REGISTRY
- SKL-UNDERSTAND-ONTOLOGY
- SKL-EXTEND-ONTOLOGY
---

# Write product design

## instruction

Select the documents the task actually requires. Return documents with collection, name, body (Markdown with contract headings), and links (declared predicates mapped to arrays of document references). A flow specifies its requirements and uses existing or newly designed components. A component describes experience, states and acceptance examples. Preserve user feedback and cite source IDs. Return only authored proposals. Use needsInput when a material decision remains unresolved.

## enhances

- AGT-DESIGN
- WFL-DESIGN

## references

- SKL-CITE-GENERATION
- SKL-QUERY-REGISTRY
- SKL-UNDERSTAND-ONTOLOGY
- SKL-EXTEND-ONTOLOGY
