# Glossary

| Term | Meaning |
| --- | --- |
| Hub document | One Markdown object with address, envelope, body, and anchor |
| Corpus | `foundation` or `product` |
| Factory release | Immutable foundation prefix, same bytes in every client |
| Foundation ontology | Factory classes, predicates, shapes, and policy for one release |
| Ontology object | One versioned concept, class, predicate, or shape on the lake |
| Object pin | The current version of an ontology object in `manifest.yaml` |
| Citation | The object versions a class, predicate, or shape version names |
| Foundation view | Factory release documents and installed capabilities |
| World view | Client, industry, policy, organization, user, role, and permission documents layered on a product |
| Product view | Product intention: features, objectives, journeys, interactions, requirements, flows, discovery, and evidence |
| Design view | How the product is realized: decisions, specifications, components, and services |
| Runtime view | Implementations, verifications, releases, and observations |
| Platform revision | Installed capabilities for this environment |
| Pin | `factoryRelease`, `platformRevision`, `clientId`, and `industryId` on `product.md` |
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
