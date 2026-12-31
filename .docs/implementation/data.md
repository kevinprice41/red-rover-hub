# Data

## Address

`corpus`, `scope`, `collection`, `localId`, `className`, `key`.

## Parsed document

Address, `id`, `envelope`, `body`, `raw`, `sections`, `tables`, `edges`, `findings`, `versionId`, `contentHash`.

## Edge

`subject`, `relation`, `object`, `origin`, `site`, `resolved`, optional `targetNamespace`.

## Finding

`code`, `subject`, `statement`, optional `evidence`.

Parse codes: `schema.envelope`, `identity.stem`, `identity.type`, `schema.closed`, `schema.conflict`.

Weave codes: `reference.foundation`, `reference.unresolved`.

Coverage also looks for `code.digest`. Hub parse does not emit that code.

## Pin

`factoryRelease`, `platformRevision`, `clientId`, `industryId`, `name`.

## Coverage

`unmetRequirements`, `unverifiedRequirements`, `unappliedDecisions`, `digestMismatches`.

## Update item

`id`, `kind`, `title`, `statement`, optional `ownerKey`, `ownerId`, `predicate`, `target`.

## Ontology object

`id`, `kind`, `layer`, `ontologyVersion`, plus kind-specific fields such as `definition`, `subclassOf`, `domain`, `range`, `targetClass`, `stage`, `note`.

## Ontology extension

`schemaVersion`, `concepts`, `classes`, `predicates`, `shapes`.

## Lake object

`key`, `body`, `versionId`, optional `etag`, `bucket`.

## Status

`service`, `environmentId`, `lake`, `gateway`, `projector`, `products`. `service` is `product-document-service`. `lake` is `s3` or `filesystem`.

## Session

Status plus `gateway` ready probe.

## Graph read envelope

`source` is `gateway` or `draft`. Failed gateway fallback may include `gatewayError`.

## Projection request

Unset projector: `{ requested: false, reason }`.

Configured projector: `{ requested, productId, status, body }` where `requested` is `response.ok`.
