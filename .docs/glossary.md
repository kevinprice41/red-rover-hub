# Glossary

| Term | Meaning |
| --- | --- |
| Hub document | One Markdown object with address, envelope, body, and anchor |
| Corpus | `foundation` or `product` |
| Factory release | Immutable foundation prefix, same bytes in every client |
| Platform revision | Installed contracts for this environment |
| Pin | `factoryRelease` and `platformRevision` on `product.md` |
| Generation | Immutable set of object version ids |
| Pointer | `current.json` naming the published generation |
| Weave | Typed links written in envelopes and link sections |
| Asserted edge | An edge the projector wrote because a document said so |
| Derived finding | A runtime conclusion stored in `knowledge` |
| Draft weave | Service parse of the current lake, used when no generation is published or the gateway is down |
| Hold | A finding that keeps the previous generation current |
| Product document service | The application interface in this repository |
| Validator UI | Browser client that calls `/v1` to check the service |
| Semantic gateway | Read API in `red-rover-graph` |
