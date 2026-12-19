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

const flowKey = "documentation/products/intake-recovery/product-design/FLOW-03.md";
assert(parseKey(flowKey)?.className === "DesignFlow", "FLOW-03 collection class");
assert(isProductWrite(flowKey), "product write allowed");
assert(!isProductWrite("documentation/foundation/2026.12/decisions/ADR-OWNERSHIP.md"), "foundation write rejected");

const weave = buildWeave(documents, "intake-recovery");
assert(weave.pin?.factoryRelease === "2026.12", "factory pin");
assert(weave.byId.has("doc:product:intake-recovery:REQ-014"), "requirement present");
assert(weave.byId.has("doc:foundation:2026.12:ADR-OWNERSHIP"), "foundation decision present");

const walk = neighborhood(weave, "doc:product:intake-recovery:SYM-recovery-handler", 3);
const relations = new Set(walk.map((edge) => `${edge.relation}:${edge.object}`));
assert(
  [...relations].some((item) => item.includes("implementsSpec") && item.includes("SPEC-recovery-api")),
  "symbol implements the spec",
);

const coverage = coverageOf(weave, "intake-recovery");
assert(coverage.unmetRequirements.length === 0, `intake requirements should be satisfied: ${coverage.unmetRequirements}`);

const pickup = buildWeave(documents, "store-pickup");
const pickupCoverage = coverageOf(pickup, "store-pickup");
assert(pickup.byId.has("doc:product:store-pickup:REQ-02"), "store pickup requirement");

const updates = planUpdates(weave, "intake-recovery", coverage, weave.findings);
assert(Array.isArray(updates), "update plan");

const raw = (await lake.get(flowKey))?.body || "";
const linked = applyLink(raw, "satisfies", "REQ-014");
const parsed = parseDocument(flowKey, linked);
assert(parsed?.edges.some((edge) => edge.relation === "satisfies"), "satisfies edge parsed");

const token = (payload: Record<string, unknown>) =>
  `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;
const authSettings = { ...loadSettings(), requireAuth: true, environmentId: "local", issuerUrl: "" };
const scoped = authenticate(authSettings, `Bearer ${token({ sub: "agent", environment: "local", products: ["intake-recovery"] })}`);
authorizeProduct(scoped, "intake-recovery");
let denied = false;
try {
  authorizeProduct(scoped, "store-pickup");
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
assert((status.body.products as string[]).includes("intake-recovery"), "status lists products");
assert(status.body.service === "product-document-service", "service name");

const library = await call("/v1/products/intake-recovery");
assert(library.status === 200, "product library");
assert((library.body.collections as Record<string, unknown>)["product-design"], "product-design collection");

const flow = await call(
  "/v1/documents?key=documentation/products/intake-recovery/product-design/FLOW-03.md&productId=intake-recovery",
);
assert(flow.status === 200, "read flow");
assert((flow.body.document as { id: string }).id === "doc:product:intake-recovery:FLOW-03", "flow id");

const foundationWrite = await call("/v1/documents", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ key: "documentation/foundation/2026.12/decisions/ADR-OWNERSHIP.md", raw: "nope" }),
});
assert(foundationWrite.status === 403, "foundation write rejected by the service");

const projectionWrite = await call("/v1/documents", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ key: "documentation/projections/product/intake-recovery/current.json", raw: "{}" }),
});
assert(projectionWrite.status === 403, "projection write rejected");

const coverageResponse = await call("/v1/products/intake-recovery/coverage");
assert(coverageResponse.status === 200, "coverage");
assert(Array.isArray(coverageResponse.body.unmetRequirements), "coverage shape");

const walkResponse = await call(
  "/v1/products/intake-recovery/graph/neighborhood/doc:product:intake-recovery:SYM-recovery-handler",
);
assert(walkResponse.status === 200, "neighborhood");
assert((walkResponse.body.edges as unknown[]).length > 0, "neighborhood edges");

const structure = await call("/v1/products/intake-recovery/graph/structure/doc:product:intake-recovery:FLOW-03");
assert(structure.status === 200, "structure");
assert((structure.body.tables as { states?: unknown[] }).states, "flow states table");

const traverse = await call(
  "/v1/products/intake-recovery/graph/traverse/doc:product:intake-recovery:FLOW-03?predicate=satisfies",
);
assert(traverse.status === 200, "traverse");

const symbol = await call(
  "/v1/products/intake-recovery/graph/symbols/doc:product:intake-recovery:SYM-recovery-handler",
);
assert(symbol.status === 200, "symbol");

const updatesResponse = await call("/v1/products/intake-recovery/updates");
assert(updatesResponse.status === 200, "updates");
assert(Array.isArray(updatesResponse.body.items), "update items");

const project = await call("/v1/products/intake-recovery/project", { method: "POST" });
assert(project.status === 200, "project request");
assert(project.body.requested === false, "projector unset reports stored write");

const missingEdgeApi = await call("/v1/edges", { method: "POST" });
assert(missingEdgeApi.status === 404, "no edge write route");

console.log(
  JSON.stringify(
    {
      documents: documents.length,
      intakeEdges: weave.edges.length,
      pickupUnmet: pickupCoverage.unmetRequirements,
      updates: updates.length,
    },
    null,
    2,
  ),
);
