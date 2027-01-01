# Documents

`parseDocument` turns a lake object into a parsed document. Keys that `parseKey` rejects return null.

## Frontmatter

Missing `---` YAML frontmatter records finding `schema.envelope` and treats the whole file as body. The frontmatter regex requires a newline after the opening `---`.

If the collection is not `product` and frontmatter `id` differs from the filename stem, finding `identity.stem` is recorded. Missing `id` uses the filename stem.

If frontmatter `type` is set and is neither the collection class nor a subclass of that class in the extra class map, finding `identity.type` is recorded. The seed product-a user `USR-01` declares type `RecordOwnerUser`, which subclasses `User`.

## Body

Level-2 headings split sections. Markdown tables become named row lists. Parse does not emit child records. A table needs at least two rows. A divider row is optional. Rows whose cell count does not match the header are dropped.

## Edges

Allowed predicates are `FACTORY_PREDICATES` plus extra predicates from the composed product ontology.

Envelope keys `id`, `type`, `name`, `status`, `schemaVersion`, and `labels` are ignored. Other envelope values that are not arrays are ignored. Array keys outside the predicate set record `schema.closed`. Allowed keys become frontmatter edges. Tokens are resolved immediately to hub ids. `labels` is not a predicate.

A level-2 heading whose name is an allowed predicate contributes body edges from markdown links and bare `- token` lines.

When the envelope already names targets for that predicate and the body names a different target, finding `schema.conflict` is recorded and the body edge is dropped.

Wikilinks become `references` edges.

Product documents also get a structural `partOf` edge to the product hub.

Parsed edges start with `resolved: true`. The weave recomputes resolution.

## Edge record

`subject`, `relation`, `object`, `origin`, `site`, `resolved`, optional `targetNamespace`.

Origins: `frontmatter`, `body`, `wikilink`, `structural`.

## Token resolve

| Token | Result |
| --- | --- |
| `doc:...` | used as-is |
| `foundation:<local>` | `PLAT-` or `STACK-` locals use scope `env-184`; others use `2026.12`. The weave later rewrites from the product pin |
| path with `/` | last segment, `.md` stripped. Product token `product` becomes the product hub |
| `product` on a product document | product hub |
| other | hub id in the document corpus and scope |

`namespaceFor` sets `platform-<scope>` for foundation env scopes or `PLAT-` locals, and `foundation-<scope>` for other foundation ids.

## Link write

`applyLink` requires frontmatter. It appends the target to the predicate list if missing, rewrites YAML, and adds a `## predicate` section when missing. If the heading exists and the body does not already contain the target string, it replaces the heading line with the heading plus a `- target` line. It does not insert into an existing section body beyond that replacement.

## Labels

`resolveLabels` in `app/src/server/labels.ts` builds the document label set after parse.

| Address | Default labels |
| --- | --- |
| Foundation document | `rr:foundation`, `rr:foundation:hub`, `rr:foundation:hub:<collection>`, `rr:class:internal` |
| Foundation registry page | those labels plus `rr:foundation:registry:<kind>` |
| Product document | `rr:product:<productId>`, `rr:product:<productId>:hub`, `rr:product:<productId>:hub:<collection>`, `rr:class:product` |
| Product registry page | those labels plus `rr:product:<productId>:registry:<kind>` |

Frontmatter `labels`, when it is an array, appends extra labels. Duplicates and empty strings are dropped. The seed corpus currently relies on the default labels. HTTP reads require `read` on every resolved label. HTTP writes require `write` on every resolved label.

## Record fields

Parsed document: address, id, envelope, body, raw, sections, tables, edges, findings, versionId, contentHash, labels.

Finding: `code`, `subject`, `statement`, optional `evidence`.

`contentHash` is `sha256:` plus the SHA-256 of the raw file.
