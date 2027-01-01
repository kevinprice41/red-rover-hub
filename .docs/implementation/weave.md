# Weave

`loadDocuments` lists `documentation/foundation/` and `documentation/products/`, skips keys that `parseKey` rejects, parses Markdown documents, and injects virtual design-system documents for each product that pins a client system.

Product parse extras come from `composedParseExtras`. A failed ontology load uses empty extras.

## Pin

`productPin` reads the product document and returns:

- `factoryRelease`
- `platformRevision`
- `clientId`
- `industryId`
- `name`

`designSystem` stays on the product envelope. The pin type does not include it.

## Pin scope

`buildWeave(documents, productId)`:

- Product documents whose scope is not `productId` are dropped.
- Foundation documents are kept only when their scope equals the product pin `factoryRelease` or `platformRevision`.
- If the pin is missing, foundation documents are all kept.

## Foundation rewrite

`rewriteFoundation` runs for every edge whose object starts with `doc:foundation:`:

1. If the local id starts with `PLAT-`, rewrite to `doc:foundation:<platformRevision>:<local>`.
2. Else if the factory id is missing and the platform id is present, rewrite to the platform id.
3. Else rewrite to `doc:foundation:<factoryRelease>:<local>`.

`STACK-` locals are rewritten to the factory release unless step 2 applies.

Resolution is true when the rewritten object is in `byId`, or the object contains `.AC-`, or the local id ends with `.<digits>`. `partOf` is always resolved.

Unresolved product edges become findings `reference.foundation` when the target starts with `doc:foundation:`, otherwise `reference.unresolved`. Foundation documents do not emit those findings.

`targetNamespace` is `platform-<platformRevision>` when the rewritten object scope equals the platform pin, otherwise `foundation-<factoryRelease>` for foundation targets.

## Coverage

`coverageOf` for a product:

- `unmetRequirements`: product requirements with `status: approved` whose id is not an object of a `specifies` edge
- `unverifiedRequirements`: product requirements with `status: approved` whose id is not an object of a `verifies` edge after stripping a trailing `.<token>`
- `unappliedDecisions`: foundation decisions whose id is not an object of a `conformsTo` edge
- `digestMismatches`: weave findings with code `code.digest`

Hub parse never emits `code.digest`. Draft coverage therefore reports an empty digest list unless a finding already carries that code.

## Draft search

`searchWeave` requires a non-empty query. It keeps documents whose name, body, or id contains the needle as a substring, case-insensitive. Optional `collection` filters. `options.stage` is accepted and unused. It keeps the first 20 matches in weave document order. Hits are `{ id, name, snippet }` with snippet the first 180 characters of collapsed body whitespace.

The `/v1` search route first drops documents the caller cannot `read`, then may filter by stage and collection.

## Neighborhood

`neighborhood` walks resolved edges for `hops` steps, default 2. Optional predicate set limits relations. Edges are unique by subject, relation, and object.

## Library

`libraryFor` groups product documents by collection with key, id, localId, type, name, status, and collection.

## Weave record

`documents`, `byId`, `edges`, `findings`, `pin`.
