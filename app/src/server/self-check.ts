import { createServer } from "node:http";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { authenticate, authorizeProduct } from "./auth.js";
import { createService } from "./service.js";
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

const labelsDoc = parseDocument(
  flowKey,
  `---\nid: FLOW-01\ntype: DesignFlow\nname: Flow\nstatus: draft\nschemaVersion: "1.0"\nlabels:\n  - rr:product:product-a:hub:product-design:FLOW-01\n---\n# Flow\n`,
);
assert(labelsDoc?.labels.includes("rr:product:product-a:hub:product-design"), "default product labels");
assert(labelsDoc?.labels.includes("rr:product:product-a:hub:product-design:FLOW-01"), "frontmatter labels union");
assert(!labelsDoc?.edges.some((edge) => edge.relation === "labels"), "labels frontmatter is not a predicate");

const { publicKey, privateKey } = await generateKeyPair("RS256");
const jwk = await exportJWK(publicKey);
jwk.kid = "self-check";
jwk.alg = "RS256";
jwk.use = "sig";
const issuer = "http://127.0.0.1:0/realms/red-rover";
const accessBySub: Record<string, { actions: string[]; grants: string[]; denies: string[] }> = {
  "user-184": {
    actions: ["read", "query"],
    grants: ["rr:product:product-a:hub:requirements", "rr:product:product-a:hub:evidence", "rr:class:product"],
    denies: [],
  },
  "user-185": {
    actions: ["read", "query"],
    grants: ["rr:product:product-a:hub:architecture", "rr:class:product"],
    denies: [],
  },
  "user-186": {
    actions: ["read", "query", "write"],
    grants: ["rr:product:product-a:hub:requirements", "rr:product:product-a:hub:evidence", "rr:class:product"],
    denies: [],
  },
  "user-deny": {
    actions: ["read", "query"],
    grants: ["rr:product:product-a", "rr:class:product"],
    denies: ["rr:product:product-a:hub:architecture"],
  },
};
const mock = createServer((req, res) => {
  const url = req.url || "";
  if (url.endsWith("/protocol/openid-connect/certs")) {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ keys: [jwk] }));
    return;
  }
  const match = url.match(/\/v1\/subjects\/([^/]+)\/access/);
  if (match) {
    const sub = decodeURIComponent(match[1]);
    const access = accessBySub[sub] || { actions: [], grants: [], denies: [] };
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ sub, ...access }));
    return;
  }
  res.statusCode = 404;
  res.end();
});
await new Promise<void>((resolve) => mock.listen(0, "127.0.0.1", resolve));
const mockPort = (mock.address() as { port: number }).port;
const mockIssuer = `http://127.0.0.1:${mockPort}/realms/red-rover`;
const authSettings = {
  ...loadSettings(),
  requireAuth: true,
  environmentId: "local",
  issuerUrl: mockIssuer,
  jwksUrl: `${mockIssuer}/protocol/openid-connect/certs`,
  rbacUrl: `http://127.0.0.1:${mockPort}`,
  audience: "document-hub",
};
async function sign(sub: string) {
  return new SignJWT({ sub, environment: "local" })
    .setProtectedHeader({ alg: "RS256", kid: "self-check" })
    .setIssuer(mockIssuer)
    .setAudience("document-hub")
    .setExpirationTime("5m")
    .sign(privateKey);
}
const unsigned = `h.${Buffer.from(JSON.stringify({ sub: "user-184" })).toString("base64url")}.s`;
let unsignedRejected = false;
try {
  await authenticate(authSettings, `Bearer ${unsigned}`);
} catch (error) {
  unsignedRejected = (error as { status?: number }).status === 401;
}
assert(unsignedRejected, "unsigned token is 401 when auth is required");
const alexCaller = await authenticate(authSettings, `Bearer ${await sign("user-184")}`);
authorizeProduct(alexCaller, "product-a");

const authApp = createService(authSettings, lake);
async function authCall(path: string, sub: string, init?: RequestInit) {
  const headers = { authorization: `Bearer ${await sign(sub)}`, ...(init?.headers || {}) };
  const response = await authApp.request(path, { ...init, headers });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body: body as Record<string, unknown> };
}
const alexReq = await authCall("/documents?key=documentation/products/product-a/requirements/REQ-01.md", "user-184");
assert(alexReq.status === 200, "Alex can read a product-a requirement");
const alexArch = await authCall("/documents?key=documentation/products/product-a/architecture/ADR-01.md", "user-184");
assert(alexArch.status === 403, "Alex cannot read architecture");
const blairArch = await authCall("/documents?key=documentation/products/product-a/architecture/ADR-01.md", "user-185");
assert(blairArch.status === 200, "Blair can read architecture");
const blairReq = await authCall("/documents?key=documentation/products/product-a/requirements/REQ-01.md", "user-185");
assert(blairReq.status === 403, "Blair cannot read requirements");
const caseyWrite = await authCall("/documents", "user-186", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    key: "documentation/products/product-a/requirements/REQ-01.md",
    raw: (await lake.get("documentation/products/product-a/requirements/REQ-01.md"))?.body,
  }),
});
assert(caseyWrite.status === 200, "Casey can write a requirement");
const caseyArchWrite = await authCall("/documents", "user-186", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    key: "documentation/products/product-a/architecture/ADR-01.md",
    raw: (await lake.get("documentation/products/product-a/architecture/ADR-01.md"))?.body,
  }),
});
assert(caseyArchWrite.status === 403, "Casey cannot write architecture");
const denyArch = await authCall("/documents?key=documentation/products/product-a/architecture/ADR-01.md", "user-deny");
assert(denyArch.status === 403, "nested deny hides architecture under a product-a grant");
const denyReq = await authCall("/documents?key=documentation/products/product-a/requirements/REQ-01.md", "user-deny");
assert(denyReq.status === 200, "nested deny keeps requirements");
const alexProducts = await authCall("/products", "user-184");
assert(
  ((alexProducts.body.products as { id: string }[]) || []).some((item) => item.id === "product-a"),
  "Alex sees product-a",
);
assert(
  !((alexProducts.body.products as { id: string }[]) || []).some((item) => item.id === "product-b"),
  "GET /v1/products hides products the caller cannot read",
);
const alexSearch = await authCall("/products/product-a/search?q=requirement", "user-184");
assert(
  ((alexSearch.body.hits as { id: string }[]) || []).every((hit) => !hit.id.includes("ADR-")),
  "search returns the intersection of query filters and RBAC access",
);
mock.close();
void issuer;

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
