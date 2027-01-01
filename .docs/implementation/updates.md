# Updates

`planUpdates` turns coverage gaps and findings into proposed document edits. It does not write the lake.

## Inputs

- Product weave
- Coverage
- Findings

The `/v1` updates route uses coverage and validation from the graph client against the readable product weave. Findings are `validation.manifestFindings` when present, otherwise `weave.findings`.

## Items

| Source | Item |
| --- | --- |
| Unmet requirement | `unmet-requirement`. Owner is the first product `DesignFlow`. Predicate `specifies`. Target is the requirement local id |
| Unverified requirement | `unverified-requirement`. Owner is the first product `Verification`. Predicate `verifies`. Target is the requirement local id |
| Unapplied decision | `unapplied-decision`. Owner is the first product `Decision`. Predicate `conformsTo`. Target is `foundation:<local>` |
| Finding | kind and title are the finding code. Statement is the finding statement. Owner is the weave document for `finding.subject` when present |

Each item has `id`, `kind`, `title`, `statement`, and optional `ownerKey`, `ownerId`, `predicate`, `target`.

If the product has no DesignFlow, Verification, or Decision, the corresponding items still appear with empty owner fields.

## Apply path

The validator Updates page can open the owner document or PUT `{ key, predicate, target }` to `/v1/documents`. There is no dedicated apply-update route.

The current self-check reports `updates: 0` for the seed product-a weave after its ontology write.
