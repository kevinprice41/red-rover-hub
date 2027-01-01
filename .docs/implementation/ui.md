# UI

The validator is a React app in `app/src/web`. Vite builds it to `app/dist/web`. The server serves those files. Dev uses Vite on port 5177 and proxies `/api`, `/v1`, `/healthz`, and `/readyz` to 4177.

## Hash routes

| Hash | Page |
| --- | --- |
| `#/library` | Product list and document library. Default when the hash is empty or unknown |
| `#/document/<key>` | Document editor |
| `#/graph` | Product graph |
| `#/coverage` | Coverage and validation |
| `#/updates` | Update plan |
| `#/generation` | Projection pointer and weave counts |
| `#/design/<page>` | Documentation index from `/api/docs`. Default page `README.md` |

The nav label for documentation is Design.

## API client

`api.ts` calls `/v1` with JSON. It reads `sessionStorage` key `rr.token` and, when that value is non-empty, sends `Authorization: Bearer <token>`. Documentation file reads also send that header. The UI does not write `rr.token` and does not call `GET /v1/access/me`. `api.session()` calls `/v1/status`, not `/api/session`. The status bar therefore shows gateway ready from `/v1/status`. With `REQUIRE_AUTH=true` and an empty `rr.token`, authenticated `/v1` calls receive 401 while `/v1/status` still loads.

## Pages

Library loads `/v1/products/:id`, searches `/v1/products/:id/search`, and lists product collections plus foundation documents. Those responses already drop documents the caller cannot read. The product picker still uses the unauthenticated `/v1/status` product list.

Document loads `/v1/documents` with `productId`, then neighborhood, then foundation hops for neighborhood edges whose relation is in the UI set `conformsTo`, `usesTechnology`, `extends`, `constrainedBy`, `constrains`, `deployedTo`. That UI set is smaller than `FOUNDATION_HOPS` in `model.ts`, which also includes `employs`, `enhances`, `maySelect`, and `permits`. Writable documents show a textarea and Save. Foundation documents and design-system aliases are read-only.

Graph loads `/v1/products/:id/graph` and draws `GraphView`. Selecting a node lists incident edges and a link to the document. The graph page does not load neighborhood on click.

Coverage loads coverage and validation. It shows unmet, unverified, and unapplied lists, plus validation `manifestFindings`. It does not show `digestMismatches`.

Updates loads `/v1/products/:id/updates`. An item with owner, predicate, and target can PUT a link.

Generation loads `/v1/products/:id/generation` and can POST `/project`.

Design loads `/api/docs` and renders the selected file with a small Markdown renderer. Relative `.md` links become `#/design/...`. Images load from `/api/docs/`.

## Graph drawing

`GraphView` places nodes in columns by type. Foundation nodes go in a final column. Unknown types go in the last product column. Selecting a node lists incident edges. The graph page does not load neighborhood on click.

## Product picker

The header select defaults to `product-a`. If status products do not include the current id, the first status product is selected. Opening a product document whose key belongs to another product switches the picker.
