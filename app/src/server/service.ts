import { Hono } from "hono";
import { allowed, authenticate, authorize, authorizeProduct, httpError, type Caller } from "./auth.js";
import type { Settings } from "./config.js";
import {
  readContext,
  readCoverage,
  readDocument,
  readFoundationHop,
  readNeighborhood,
  readProductGraph,
  readSearch,
  readStructure,
  readSymbol,
  readTraverse,
  readValidation,
  requestProjection,
  gatewayReady,
} from "./graph.js";
import { isProductWrite, parseKey } from "./identity.js";
import {
  composedParseExtras,
  isFoundationOntologyKey,
  ontologyManifestKey,
  objectKindBucket,
  parseExtension,
  productOntologyPayload,
  readFoundationOntology,
  readProductExtension,
  validateExtension,
  writeProductExtension,
  writeProductObjects,
} from "./ontology.js";
import { readJson, type Lake } from "./lake.js";
import { applyLink, parseDocument } from "./parse.js";
import { collectionsFor, documentInStage, isStageId, STAGES, stageContract } from "../shared/stages.js";
import { planUpdates } from "./updates.js";
import { buildWeave, clientDesignKey, libraryFor, loadDocuments, productPin, searchWeave, type Weave } from "./weave.js";
import type { ParsedDocument } from "../shared/model.js";

export function createService(settings: Settings, lake: Lake): Hono {
  const service = new Hono();

  service.onError((error, c) => {
    const status = (error as { status?: number }).status;
    if (status === 401 || status === 403 || status === 400) {
      return c.json({ error: error.message }, status);
    }
    return c.json({ error: error.message || "service error" }, 500);
  });

  async function weaveFor(productId: string) {
    const documents = await loadDocuments(lake);
    return { documents, weave: buildWeave(documents, productId) };
  }

  async function caller(header: string | undefined) {
    return authenticate(settings, header);
  }

  async function scoped(header: string | undefined, productId: string) {
    const next = await caller(header);
    authorizeProduct(next, productId);
    return next;
  }

  function canRead(access: Caller["access"], doc: ParsedDocument) {
    return allowed(access, "read", doc.labels);
  }

  function visibleDocuments(access: Caller["access"], documents: ParsedDocument[]) {
    return documents.filter((doc) => canRead(access, doc));
  }

  function visibleWeave(access: Caller["access"], weave: Weave): Weave {
    const documents = visibleDocuments(access, weave.documents);
    const byId = new Map(documents.map((doc) => [doc.id, doc]));
    return {
      ...weave,
      documents,
      byId,
      edges: weave.edges.filter((edge) => byId.has(edge.subject) && (byId.has(edge.object) || edge.object.startsWith("doc:foundation:"))),
      findings: weave.findings.filter((finding) => !finding.subject.startsWith("doc:") || byId.has(finding.subject)),
    };
  }

  service.get("/status", async (c) => {
    const documents = await loadDocuments(lake);
    const products = [
      ...new Set(documents.filter((doc) => doc.address.corpus === "product").map((doc) => doc.address.scope)),
    ].sort();
    return c.json({
      service: "product-document-service",
      environmentId: settings.environmentId,
      lake: settings.foundationBucket || settings.productBucket ? "s3" : "filesystem",
      gateway: await gatewayReady(settings),
      projector: Boolean(settings.projectorUrl),
      products,
    });
  });

  service.get("/access/me", async (c) => {
    const current = await caller(c.req.header("authorization"));
    return c.json({
      sub: current.access.sub,
      actions: [...current.access.actions].sort(),
      grants: current.access.grants,
      denies: current.access.denies,
    });
  });

  service.get("/products", async (c) => {
    const current = await caller(c.req.header("authorization"));
    const documents = visibleDocuments(current.access, await loadDocuments(lake));
    const ids = [
      ...new Set(documents.filter((doc) => doc.address.corpus === "product").map((doc) => doc.address.scope)),
    ].sort();
    const products = [];
    for (const id of ids) {
      const pin = productPin(documents, id);
      const pointer = await readJson<Record<string, unknown>>(lake, `documentation/projections/product/${id}/current.json`);
      products.push({ id, pin, pointer });
    }
    return c.json({ products });
  });

  service.get("/products/:id", async (c) => {
    const productId = c.req.param("id");
    const current = await scoped(c.req.header("authorization"), productId);
    const { weave: raw } = await weaveFor(productId);
    const weave = visibleWeave(current.access, raw);
    const pointer = await readJson(lake, `documentation/projections/product/${productId}/current.json`);
    return c.json({
      productId,
      pin: weave.pin,
      pointer,
      collections: libraryFor(weave, productId),
      foundation: weave.documents
        .filter((doc) => doc.address.corpus === "foundation")
        .map((doc) => ({
          key: doc.address.key,
          id: doc.id,
          localId: doc.address.localId,
          type: doc.address.className,
          name: String(doc.envelope.name || doc.address.localId),
          collection: doc.address.collection,
          scope: doc.address.scope,
        })),
      stages: Object.values(STAGES),
    });
  });

  service.get("/products/:id/stages", async (c) => {
    const productId = c.req.param("id");
    await scoped(c.req.header("authorization"), productId);
    return c.json({ productId, stages: Object.values(STAGES) });
  });

  service.get("/products/:id/stages/:stage", async (c) => {
    const productId = c.req.param("id");
    const stage = c.req.param("stage");
    const current = await scoped(c.req.header("authorization"), productId);
    if (!isStageId(stage)) return c.json({ error: "unknown stage" }, 400);
    const { weave: raw } = await weaveFor(productId);
    const weave = visibleWeave(current.access, raw);
    const contract = stageContract(stage);
    const documents = weave.documents
      .filter((doc) =>
        documentInStage(doc.address.collection, doc.address.corpus, stage, doc.envelope.stage),
      )
      .map((doc) => ({
        key: doc.address.key,
        id: doc.id,
        localId: doc.address.localId,
        type: doc.address.className,
        name: String(doc.envelope.name || doc.address.localId),
        status: String(doc.envelope.status || "draft"),
        collection: doc.address.collection,
        corpus: doc.address.corpus,
        kind: doc.envelope.kind,
        stage: doc.envelope.stage,
      }));
    return c.json({ productId, stage: contract, documents });
  });

  service.get("/documents", async (c) => {
    const key = c.req.query("key") || "";
    const address = parseKey(key);
    if (!address) return c.json({ error: "not a hub document", key }, 400);
    const current = address.corpus === "product"
      ? await scoped(c.req.header("authorization"), address.scope)
      : await caller(c.req.header("authorization"));
    const requestedVersion = c.req.query("versionId") || undefined;
    let sourceKey = key;
    if (address.corpus === "product" && address.collection === "design-system") {
      const productKey = `documentation/products/${address.scope}/product.md`;
      const productObject = await lake.get(productKey);
      const product = productObject && parseDocument(productKey, productObject.body);
      if (!product || product.envelope.designSystem !== address.localId) return c.json({ error: "Unknown design-system pin" }, 404);
      sourceKey = clientDesignKey(product);
    }
    const cited = requestedVersion ? undefined : await citedVersion(lake, key, sourceKey);
    const object = await lake.get(sourceKey, requestedVersion || cited);
    if (!object) return c.json({ error: "not found" }, 404);
    const extra = address.corpus === "product" ? await composedParseExtras(lake, address.scope) : { predicates: [], classes: {} };
    const parsed = parseDocument(key, object.body, object.versionId, extra.predicates, extra.classes);
    if (!parsed) return c.json({ error: "not a hub document", key }, 400);
    authorize(current.access, "read", parsed.labels);
    const productId = address.corpus === "product" ? address.scope : c.req.query("productId") || "";
    const graph = productId
      ? await readDocument(settings, (await weaveFor(productId)).weave, productId, parsed.id, c.req.header("authorization"))
      : null;
    return c.json({
      document: parsed,
      writable: address.corpus === "product" && address.collection !== "design-system",
      cited: Boolean(cited) && !requestedVersion,
      graph,
    });
  });

  service.put("/documents", async (c) => {
    const body = await c.req.json<{ key?: string; raw?: string; predicate?: string; target?: string; stage?: string }>();
    const key = body.key || "";
    const address = parseKey(key);
    const current = address?.corpus === "product"
      ? await scoped(c.req.header("authorization"), address.scope)
      : await caller(c.req.header("authorization"));
    if (key.startsWith("documentation/projections/")) {
      return c.json({ error: "Projection objects are written by the projector." }, 403);
    }
    if (isFoundationOntologyKey(key)) {
      return c.json({ error: "Foundation ontology is immutable." }, 403);
    }
    if (!isProductWrite(key)) {
      return c.json({ error: "Only product documents may be written." }, 403);
    }
    if (!address) return c.json({ error: "not a hub document" }, 400);
    if (address.collection === "design-system") return c.json({ error: "Edit the client-owned design system" }, 403);
    let raw = body.raw;
    if (!raw) {
      const current = await lake.get(key);
      if (!current) return c.json({ error: "not found" }, 404);
      raw = current.body;
    }
    if (body.predicate && body.target) raw = applyLink(raw, body.predicate, body.target);
    const extra = await composedParseExtras(lake, address.scope);
    const parsed = parseDocument(key, raw, "local", extra.predicates, extra.classes);
    if (!parsed) return c.json({ error: "write is not a hub document" }, 400);
    authorize(current.access, "write", parsed.labels);
    if (parsed.address.scope !== address.scope) throw httpError(403, "write leaves the product prefix");
    if (body.stage) {
      if (!isStageId(body.stage)) return c.json({ error: "unknown stage" }, 400);
      const writable = collectionsFor(body.stage, true);
      if (!writable.has(parsed.address.collection)) {
        return c.json({ error: `stage ${body.stage} cannot write ${parsed.address.collection}` }, 403);
      }
    }
    const versionId = await lake.put(key, raw);
    const projection = await requestProjection(settings, address.scope);
    return c.json({ key, versionId, document: parsed, projection });
  });

  service.get("/ontology", async (c) => {
    const current = await caller(c.req.header("authorization"));
    authorize(current.access, "read", ["rr:foundation"]);
    const release = c.req.query("release") || "2026.12";
    return c.json(await readFoundationOntology(lake, release));
  });

  service.get("/products/:id/ontology", async (c) => {
    const productId = c.req.param("id");
    const current = await scoped(c.req.header("authorization"), productId);
    authorize(current.access, "read", [`rr:product:${productId}`]);
    const pin = productPin(await loadDocuments(lake), productId);
    return c.json(await productOntologyPayload(lake, productId, pin?.factoryRelease || "2026.12"));
  });

  service.put("/ontology", async (c) => {
    const body = await c.req.json<{
      productId?: string;
      key?: string;
      raw?: string;
      object?: Record<string, unknown>;
      objects?: Record<string, Record<string, Record<string, unknown>>>;
    }>();
    const productId = body.productId || "";
    const key = body.key || (productId ? ontologyManifestKey(productId) : "");
    if (isFoundationOntologyKey(key) || key.startsWith("documentation/foundation/")) {
      return c.json({ error: "Foundation ontology is immutable." }, 403);
    }
    if (!productId) {
      return c.json({ error: "Product ontology writes need a productId." }, 400);
    }
    const current = await scoped(c.req.header("authorization"), productId);
    authorize(current.access, "write", [`rr:product:${productId}`]);
    const pin = productPin(await loadDocuments(lake), productId);
    try {
      let written;
      if (body.object || body.objects) {
        const objects = body.objects || {};
        if (body.object) {
          const kind = String(body.object.kind || "");
          const id = String(body.object.id || "");
          const bucket = objectKindBucket(kind);
          if (!bucket || !id) throw new Error("Ontology object writes need kind and id");
          objects[bucket] = { ...(objects[bucket] || {}), [id]: body.object };
        }
        written = await writeProductObjects(lake, productId, objects, pin?.factoryRelease);
      } else {
        const raw = body.raw || "";
        const extension = parseExtension(raw);
        validateExtension(extension);
        written = await writeProductExtension(lake, productId, raw, pin?.factoryRelease);
      }
      const projection = await requestProjection(settings, productId);
      return c.json({ ...written, projection });
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400);
    }
  });

  async function visibleFor(header: string | undefined, productId: string) {
    const current = await scoped(header, productId);
    const { weave: raw } = await weaveFor(productId);
    return { current, weave: visibleWeave(current.access, raw) };
  }

  service.get("/products/:id/graph", async (c) => {
    const productId = c.req.param("id");
    const { weave } = await visibleFor(c.req.header("authorization"), productId);
    return c.json(await readProductGraph(settings, weave, productId, c.req.header("authorization")));
  });

  service.get("/products/:id/graph/documents/:hubId", async (c) => {
    const productId = c.req.param("id");
    const hubId = decodeURIComponent(c.req.param("hubId"));
    const { current, weave } = await visibleFor(c.req.header("authorization"), productId);
    const doc = weave.byId.get(hubId);
    if (doc) authorize(current.access, "read", doc.labels);
    const result = await readDocument(settings, weave, productId, hubId, c.req.header("authorization"));
    if (!result) return c.json({ error: "not found" }, 404);
    return c.json(result);
  });

  service.get("/products/:id/graph/structure/:hubId", async (c) => {
    const productId = c.req.param("id");
    const { current, weave } = await visibleFor(c.req.header("authorization"), productId);
    const hubId = decodeURIComponent(c.req.param("hubId"));
    const doc = weave.byId.get(hubId);
    if (!doc) return c.json({ error: "not found" }, 404);
    authorize(current.access, "read", doc.labels);
    const result = await readStructure(settings, weave, productId, hubId, c.req.header("authorization"));
    if (!result) return c.json({ error: "not found" }, 404);
    return c.json(result);
  });

  service.get("/products/:id/graph/neighborhood/:hubId", async (c) => {
    const productId = c.req.param("id");
    const { weave } = await visibleFor(c.req.header("authorization"), productId);
    return c.json(await readNeighborhood(settings, weave, productId, decodeURIComponent(c.req.param("hubId")), c.req.header("authorization")));
  });

  service.get("/products/:id/graph/traverse/:hubId", async (c) => {
    const productId = c.req.param("id");
    const predicate = c.req.query("predicate") || "";
    if (!predicate) return c.json({ error: "predicate is required" }, 400);
    const { weave } = await visibleFor(c.req.header("authorization"), productId);
    return c.json(
      await readTraverse(settings, weave, productId, decodeURIComponent(c.req.param("hubId")), predicate, c.req.header("authorization")),
    );
  });

  service.get("/products/:id/graph/foundation/:hubId", async (c) => {
    const productId = c.req.param("id");
    const predicate = c.req.query("predicate") || "";
    if (!predicate) return c.json({ error: "predicate is required" }, 400);
    const { weave } = await visibleFor(c.req.header("authorization"), productId);
    return c.json(
      await readFoundationHop(settings, weave, productId, decodeURIComponent(c.req.param("hubId")), predicate, c.req.header("authorization")),
    );
  });

  service.get("/products/:id/graph/symbols/:hubId", async (c) => {
    const productId = c.req.param("id");
    const { weave } = await visibleFor(c.req.header("authorization"), productId);
    const result = await readSymbol(settings, weave, productId, decodeURIComponent(c.req.param("hubId")), c.req.header("authorization"));
    if (!result) return c.json({ error: "not found" }, 404);
    return c.json(result);
  });

  service.get("/products/:id/graph/context/:hubId", async (c) => {
    const productId = c.req.param("id");
    const { weave } = await visibleFor(c.req.header("authorization"), productId);
    const result = await readContext(settings, weave, productId, decodeURIComponent(c.req.param("hubId")), c.req.header("authorization"));
    if (!result) return c.json({ error: "not found" }, 404);
    return c.json(result);
  });

  service.get("/products/:id/coverage", async (c) => {
    const productId = c.req.param("id");
    const { weave } = await visibleFor(c.req.header("authorization"), productId);
    return c.json(await readCoverage(settings, weave, productId, c.req.header("authorization")));
  });

  service.get("/products/:id/validation", async (c) => {
    const productId = c.req.param("id");
    const { weave } = await visibleFor(c.req.header("authorization"), productId);
    return c.json(await readValidation(settings, weave, productId, c.req.header("authorization")));
  });

  service.get("/products/:id/search", async (c) => {
    const productId = c.req.param("id");
    const { weave } = await visibleFor(c.req.header("authorization"), productId);
    const stage = c.req.query("stage") || "";
    const collection = c.req.query("collection") || "";
    const result = await readSearch(settings, weave, productId, c.req.query("q") || "", c.req.header("authorization"));
    if (stage && !isStageId(stage)) return c.json({ error: "unknown stage" }, 400);
    const hits = ((result.hits as { id: string }[]) || searchWeave(weave, c.req.query("q") || "")).filter((hit) => {
      const doc = weave.byId.get(hit.id);
      if (!doc) return false;
      if (collection && doc.address.collection !== collection) return false;
      if (stage && !documentInStage(doc.address.collection, doc.address.corpus, stage, doc.envelope.stage)) return false;
      return true;
    });
    return c.json({ ...result, stage: stage || undefined, collection: collection || undefined, hits });
  });

  service.get("/products/:id/updates", async (c) => {
    const productId = c.req.param("id");
    const { weave } = await visibleFor(c.req.header("authorization"), productId);
    const authorization = c.req.header("authorization");
    const coverage = await readCoverage(settings, weave, productId, authorization);
    const validation = await readValidation(settings, weave, productId, authorization);
    const findings = [
      ...(((validation as { manifestFindings?: typeof weave.findings }).manifestFindings) || weave.findings),
    ];
    return c.json({
      source: coverage.source,
      coverage,
      validation,
      items: planUpdates(weave, productId, coverage, findings),
    });
  });

  service.post("/products/:id/project", async (c) => {
    const productId = c.req.param("id");
    await scoped(c.req.header("authorization"), productId);
    return c.json(await requestProjection(settings, productId));
  });

  service.get("/products/:id/generation", async (c) => {
    const productId = c.req.param("id");
    const { weave } = await visibleFor(c.req.header("authorization"), productId);
    const pointer = await readJson<{ generation?: number }>(lake, `documentation/projections/product/${productId}/current.json`);
    const requested = Number(c.req.query("generation") || pointer?.generation || 0);
    const manifest = requested
      ? await readJson<{ ontology?: Record<string, unknown>; generation?: number }>(
          lake,
          `documentation/projections/product/${productId}/${requested}/manifest.json`,
        )
      : null;
    return c.json({
      productId,
      pin: weave.pin,
      pointer,
      generation: requested || null,
      ontology: manifest?.ontology || null,
      documentCount: weave.documents.filter((doc) => doc.address.scope === productId).length,
      edgeCount: weave.edges.length,
      findingCount: weave.findings.length,
    });
  });

  return service;
}

async function citedVersion(lake: Lake, key: string, sourceKey = key): Promise<string | undefined> {
  const address = parseKey(key);
  if (!address || address.corpus !== "product") return undefined;
  const pointer = await readJson<{ generation?: number }>(lake, `documentation/projections/product/${address.scope}/current.json`);
  if (!pointer?.generation) return undefined;
  const manifest = await readJson<{ sources?: { key: string; versionId: string }[] }>(
    lake,
    `documentation/projections/product/${address.scope}/${pointer.generation}/manifest.json`,
  );
  return manifest?.sources?.find((item) => item.key === sourceKey)?.versionId;
}
