import { authenticate, authorizeProduct } from "./auth.js";
import { loadSettings } from "./config.js";
import { isProductWrite, parseKey } from "./identity.js";
import { openLake } from "./lake.js";
import { applyLink, parseDocument } from "./parse.js";
import { planUpdates } from "./updates.js";
import { buildWeave, coverageOf, loadDocuments, neighborhood } from "./weave.js";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const lake = openLake();
const documents = await loadDocuments(lake);
assert(documents.length > 10, `expected seed documents, got ${documents.length}`);

const flowKey = "documentation/products/product-a/product-design/FLOW-01.md";
assert(parseKey(flowKey)?.className === "DesignFlow", "FLOW-01 collection class");
assert(isProductWrite(flowKey), "product write allowed");
assert(!isProductWrite("documentation/foundation/2026.12/decisions/ADR-OWNERSHIP.md"), "foundation write rejected");
assert(!isProductWrite("documentation/foundation/2026.12/ontology/types.yaml"), "foundation ontology write rejected");

const weave = buildWeave(documents, "product-a");
assert(weave.pin?.factoryRelease === "2026.12", "factory pin");
assert(weave.pin?.clientId === "CLI-01", "client pin");
assert(weave.pin?.industryId === "IND-01", "industry pin");
assert(weave.byId.has("doc:product:product-a:REQ-01"), "requirement present");
assert(parseKey("documentation/products/product-a/clients/CLI-01.md")?.className === "Client", "client collection class");
assert(parseKey("documentation/products/product-a/users/USR-01.md")?.className === "User", "user collection class");
assert(weave.byId.has("doc:product:product-a:USR-01"), "user instance present");
assert(String(weave.byId.get("doc:product:product-a:USR-01")?.envelope.type) === "RecordOwnerUser", "user instance uses the client subclass");
assert(!weave.byId.get("doc:product:product-a:USR-01")?.findings.some((item) => item.code === "identity.type"), "subclass type is accepted for the users collection");
assert(weave.byId.has("doc:product:product-a:CLI-01"), "world client present");
assert(weave.byId.has("doc:product:product-a:WLD-01"), "world constraint present");
assert(weave.byId.has("doc:foundation:2026.12:ADR-OWNERSHIP"), "foundation decision present");
assert(parseKey("documentation/products/product-a/registry/agents/AGT-01.md")?.className === "Agent", "registry agent class");
assert(weave.byId.has("doc:product:product-a:AGT-01"), "product registry agent present");
assert(weave.byId.has("doc:foundation:2026.12:SKL-QUERY-REGISTRY"), "factory registry skill present");
assert(parseKey("documentation/foundation/platform/env-184/registry/tools/TOL-BEDROCK-INVOKE.md")?.className === "Tool", "installed platform tool class");
assert(weave.byId.has("doc:foundation:env-184:TOL-BEDROCK-INVOKE"), "installed platform tool present");

const walk = neighborhood(weave, "doc:product:product-a:SYM-01", 3);
const relations = new Set(walk.map((edge) => `${edge.relation}:${edge.object}`));
assert(
  [...relations].some((item) => item.includes("implements") && item.includes("CMP-01")),
  "implementation implements the component",
);

const coverage = coverageOf(weave, "product-a");
assert(coverage.unmetRequirements.length === 0, `product-a requirements should be satisfied: ${coverage.unmetRequirements}`);

const productB = buildWeave(documents, "product-b");
const productBCoverage = coverageOf(productB, "product-b");
assert(productB.byId.has("doc:product:product-b:REQ-02"), "product-b requirement");
assert(productB.byId.has("doc:product:product-b:CMP-02"), "product-b registry component present");
assert(productB.byId.has("doc:product:product-b:SCR-02"), "product-b registry script present");

assert(weave.byId.get("doc:product:product-a:DS-01")?.raw.includes("color.action.primary"), "client design system is readable");
assert(!productB.documents.some(doc => doc.envelope.type === "DesignSystem"), "client pins isolate design guidance");

const updates = planUpdates(weave, "product-a", coverage, weave.findings);
assert(Array.isArray(updates), "update plan");

const raw = (await lake.get(flowKey))?.body || "";
const linked = applyLink(raw, "specifies", "REQ-01");
const parsed = parseDocument(flowKey, linked);
assert(parsed?.edges.some((edge) => edge.relation === "specifies"), "specifies edge parsed");

const token = (payload: Record<string, unknown>) =>
  `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;
const authSettings = { ...loadSettings(), requireAuth: true, environmentId: "local", issuerUrl: "" };
const scoped = authenticate(authSettings, `Bearer ${token({ sub: "agent", environment: "local", products: ["product-a"] })}`);
authorizeProduct(scoped, "product-a");
let denied = false;
try {
  authorizeProduct(scoped, "product-b");
} catch {
  denied = true;
}
assert(denied, "product scope rejects another product");

process.env.HUB_NO_LISTEN = "1";
const { app } = await import("./index.js");

async function call(path: string, init?: RequestInit) {
  const response = await app.request(path, init);
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body: body as Record<string, unknown> };
}

const status = await call("/v1/status");
assert(status.status === 200, "status");
assert((status.body.products as string[]).includes("product-a"), "status lists products");
assert(status.body.service === "product-document-service", "service name");

const library = await call("/v1/products/product-a");
assert(library.status === 200, "product library");
assert((library.body.collections as Record<string, unknown>)["product-design"], "product-design collection");
assert((library.body.collections as Record<string, unknown>)["users"], "users collection");
assert(
  ((library.body.collections as Record<string, { localId: string; type: string }[]>)["users"] || []).some(
    (item) => item.localId === "USR-01" && item.type === "RecordOwnerUser",
  ),
  "library shows USR-01 typed RecordOwnerUser",
);
assert(Array.isArray(library.body.stages), "product stages");

const discovery = await call("/v1/products/product-a/stages/discovery");
assert(discovery.status === 200, "discovery stage");
assert(
  (discovery.body.documents as { localId: string }[]).some((item) => item.localId === "REQ-01"),
  "discovery stage includes requirements",
);
assert(
  (discovery.body.documents as { localId: string }[]).some((item) => item.localId === "CLI-01"),
  "discovery stage includes world client",
);
assert(
  (discovery.body.documents as { localId: string }[]).some((item) => item.localId === "USR-01"),
  "discovery stage includes world user",
);

const guideKey = "documentation/products/product-a/design-system/DS-01.md";
const guide = await call("/v1/documents?key=" + guideKey);
assert(guide.status === 200 && guide.body.writable === false, "client design system resolves read-only through product A");
const foreignGuide = await call("/v1/documents?key=" + guideKey.replace("product-a", "product-b"));
assert(foreignGuide.status === 404, "another product cannot read the client design system");

const stageWrite = await call("/v1/documents", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    key: "documentation/products/product-a/architecture/ADR-01.md",
    stage: "discovery",
    raw: (await lake.get("documentation/products/product-a/architecture/ADR-01.md"))?.body,
  }),
});
assert(stageWrite.status === 403, "discovery cannot write architecture");

const flow = await call(
  "/v1/documents?key=documentation/products/product-a/product-design/FLOW-01.md&productId=product-a",
);
assert(flow.status === 200, "read flow");
assert((flow.body.document as { id: string }).id === "doc:product:product-a:FLOW-01", "flow id");

const foundationWrite = await call("/v1/documents", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ key: "documentation/foundation/2026.12/decisions/ADR-OWNERSHIP.md", raw: "nope" }),
});
assert(foundationWrite.status === 403, "foundation write rejected by the service");

const foundationOntologyWrite = await call("/v1/ontology", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    productId: "product-a",
    key: "documentation/foundation/2026.12/ontology/types.yaml",
    raw: "classes: {}",
  }),
});
assert(foundationOntologyWrite.status === 403, "foundation ontology write rejected");

const foundationOntology = await call("/v1/ontology");
assert(foundationOntology.status === 200, "foundation ontology read");
assert(Boolean((foundationOntology.body.files as { "vocabulary.ttl"?: string } | undefined)?.["vocabulary.ttl"]), "foundation vocabulary is on the lake");
assert(foundationOntology.body.ontologyVersion === "1", "foundation ontology version");

const redefine = await call("/v1/ontology", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    productId: "product-a",
    raw: "predicates:\n  specifies:\n    domain: Requirement\n    range: Requirement\n",
  }),
});
assert(redefine.status === 400, "product ontology cannot redefine a foundation predicate");

const extensionWrite = await call("/v1/ontology", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    productId: "product-a",
    object: {
      id: "RecordOwner",
      kind: "concept",
      definition: "The caller who owns a product record",
      stage: "discovery",
      note: "self-check",
    },
  }),
});
assert(extensionWrite.status === 200, "product ontology object write");
assert(Number(((extensionWrite.body.objects as { concepts?: Record<string, number> }).concepts || {}).RecordOwner) >= 2, "product ontology object version increments");

const ontologyRead = await call("/v1/products/product-a/ontology");
assert(ontologyRead.status === 200, "product ontology read");
assert(Boolean((ontologyRead.body.extension as { concepts?: Record<string, unknown> }).concepts?.RecordOwner), "product concept stored");
assert(Boolean((ontologyRead.body.scopeOntologies as { client?: { concepts?: Record<string, unknown> } } | undefined)?.client?.concepts?.CLI01Term || (ontologyRead.body.extension as { concepts?: Record<string, unknown> }).concepts?.CLI01Term), "client ontology concept composed");
const foundationClasses = (ontologyRead.body.foundation as { classes?: string[] | Record<string, unknown> } | undefined)?.classes;
assert(
  Array.isArray(foundationClasses) ? foundationClasses.includes("User") : Boolean(foundationClasses && "User" in foundationClasses),
  "foundation User class present",
);
assert(
  Boolean(
    (ontologyRead.body.scopeOntologies as { client?: { classes?: Record<string, unknown> } } | undefined)?.client?.classes?.RecordOwnerUser ||
      (ontologyRead.body.extension as { classes?: Record<string, unknown> }).classes?.RecordOwnerUser,
  ),
  "client RecordOwnerUser subclass composed",
);
assert(Boolean((ontologyRead.body.extension as { classes?: Record<string, unknown> }).classes?.OwnedRequirement), "product class stored");
assert(Number(((ontologyRead.body.objects as { concepts?: Record<string, number> }).concepts || {}).RecordOwner) >= 2, "product ontology read returns the current object version");
assert(Boolean(await lake.get(`documentation/products/product-a/ontology/versions/concepts/RecordOwner/${((ontologyRead.body.objects as { concepts?: Record<string, number> }).concepts || {}).RecordOwner}.yaml`)), "product ontology object version snapshot stored");
const ownedBy = await lake.get("documentation/products/product-a/ontology/objects/predicates/ownedBy.yaml");
assert(Boolean(ownedBy?.body.includes("ontologyVersion: 1")), "ownedBy cites pinned object versions");

const projectionWrite = await call("/v1/documents", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ key: "documentation/projections/product/product-a/current.json", raw: "{}" }),
});
assert(projectionWrite.status === 403, "projection write rejected");

const coverageResponse = await call("/v1/products/product-a/coverage");
assert(coverageResponse.status === 200, "coverage");
assert(Array.isArray(coverageResponse.body.unmetRequirements), "coverage shape");

const graphResponse = await call("/v1/products/product-a/graph");
assert(graphResponse.status === 200, "product graph");
assert(Array.isArray(graphResponse.body.nodes) && (graphResponse.body.nodes as unknown[]).length > 0, "product graph nodes");
assert(Array.isArray(graphResponse.body.edges) && (graphResponse.body.edges as unknown[]).length > 0, "product graph edges");

const walkResponse = await call(
  "/v1/products/product-a/graph/neighborhood/doc:product:product-a:SYM-01",
);
assert(walkResponse.status === 200, "neighborhood");
assert((walkResponse.body.edges as unknown[]).length > 0, "neighborhood edges");

const structure = await call("/v1/products/product-a/graph/structure/doc:product:product-a:FLOW-01");
assert(structure.status === 200, "structure");
assert((structure.body.tables as { states?: unknown[] }).states, "flow states table");

const traverse = await call(
  "/v1/products/product-a/graph/traverse/doc:product:product-a:FLOW-01?predicate=specifies",
);
assert(traverse.status === 200, "traverse");

const symbol = await call(
  "/v1/products/product-a/graph/symbols/doc:product:product-a:SYM-01",
);
assert(symbol.status === 200, "symbol");

const updatesResponse = await call("/v1/products/product-a/updates");
assert(updatesResponse.status === 200, "updates");
assert(Array.isArray(updatesResponse.body.items), "update items");

const project = await call("/v1/products/product-a/project", { method: "POST" });
assert(project.status === 200, "project request");
assert(project.body.requested === false, "projector unset reports stored write");

const missingEdgeApi = await call("/v1/edges", { method: "POST" });
assert(missingEdgeApi.status === 404, "no edge write route");

console.log(
  JSON.stringify(
    {
      documents: documents.length,
      productAEdges: weave.edges.length,
      productBUnmet: productBCoverage.unmetRequirements,
      updates: updates.length,
    },
    null,
    2,
  ),
);
