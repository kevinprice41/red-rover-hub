# Lake

`openLake` returns the S3 lake when either bucket env is set, otherwise the filesystem lake on `LAKE_ROOT`. The optional `snapshots` flag defaults to true. Hydration preview opens the lake with snapshots off.

## Filesystem lake

`listKeys` walks a directory derived from the prefix and returns sorted relative keys that start with that prefix. A prefix that ends in `/` walks that directory. Otherwise it walks `dirname(prefix)`.

`get`:

- Unpinned reads the live file.
- A pinned `versionId` must be `sha256:` plus 64 hex digits, or `local`. Any other pin returns null.
- Pinned reads load `.hydration/blobs/<sha256(key)>/<digest>`.
- Version id on every successful read is `sha256:` plus the content digest. Etag is the hex digest. Bucket is `local`.
- Unpinned reads of non-projection keys write a snapshot when snapshots are enabled. An existing snapshot is left in place.

`put`:

- Optional `expected` etag. Mismatch throws `Concurrent write to <key>`.
- Unchanged body returns the current version id.
- Writes through a temp file named `.hydration-<uuid>`. `expected === null` creates with `link` and fails if the file exists. Otherwise `rename`.
- Service document writes omit `expected`.
- Hydration writes pass the previous digest as `expected`, or `null` for a create.

`ping` lists `LAKE_ROOT`.

## S3 lake

Custom endpoint from `AWS_ENDPOINT_URL` or `S3_ENDPOINT_URL` enables path-style addressing. Region is `AWS_DEFAULT_REGION` or `AWS_REGION`, default `us-east-1`, only when a custom endpoint is set.

| Key prefix | Bucket |
| --- | --- |
| `documentation/products/` | product bucket |
| everything else | foundation bucket |

`listKeys` pages `ListObjectsV2` and does not sort. `get` passes `VersionId` when the caller supplies one. `NoSuchKey` and `NotFound` return null. Version id falls back to `null`.

`put` sets `IfNoneMatch: *` when expected is null, and `IfMatch` when expected is a string. Content type is JSON for `.json` keys and Markdown otherwise. Returns the S3 version id or `null`.

`ping` lists `documentation/`.

## JSON helper

`readJson` loads a key and parses JSON. Missing keys return null.

## Cited versions

Product document reads without `versionId` look up `documentation/projections/product/<id>/current.json` and the generation manifest `sources` entry whose key matches the source key. Filesystem pins then read the snapshot for that digest. S3 pins pass the version id to GetObject.

This checkout has no `product-a` or `product-b` current pointer, so cited reads for the seed products return the live file.
