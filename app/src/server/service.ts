import { Hono } from "hono";
import { authenticate, authorizeProduct, httpError } from "./auth.js";
import type { Settings } from "./config.js";
import {
  readContext,
  readCoverage,
  readDocument,
  readFoundationHop,
  readNeighborhood,
  readSearch,
  readStructure,
  readSymbol,
  readTraverse,
  readValidation,
  requestProjection,
  gatewayReady,
} from "./graph.js";
import { isProductWrite, parseKey } from "./identity.js";
import { readJson, type Lake } from "./lake.js";
import { applyLink, parseDocument } from "./parse.js";
import { planUpdates } from "./updates.js";
import { buildWeave, libraryFor, loadDocuments, productPin } from "./weave.js";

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

  function caller(header: string | undefined) {
    return authenticate(settings, header);
  }

  function scoped(header: string | undefined, productId: string) {
    const next = caller(header);
    authorizeProduct(next, productId);
    return next;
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

  service.get("/products", async (c) => {
    caller(c.req.header("authorization"));
    const documents = await loadDocuments(lake);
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
    scoped(c.req.header("authorization"), productId);
    const { weave } = await weaveFor(productId);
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
    });
  });

  service.get("/documents", async (c) => {
    const key = c.req.query("key") || "";
    const address = parseKey(key);
    if (!address) return c.json({ error: "not a hub document", key }, 400);
    if (address.corpus === "product") scoped(c.req.header("authorization"), address.scope);
    else caller(c.req.header("authorization"));
    const requestedVersion = c.req.query("versionId") || undefined;
    const cited = requestedVersion ? undefined : await citedVersion(lake, key);
    const object = await lake.get(key, requestedVersion || cited);
    if (!object) return c.json({ error: "not found" }, 404);
    const parsed = parseDocument(key, object.body, object.versionId);
    if (!parsed) return c.json({ error: "not a hub document", key }, 400);
    const productId = address.corpus === "product" ? address.scope : c.req.query("productId") || "";
    const graph = productId
      ? await readDocument(settings, (await weaveFor(productId)).weave, productId, parsed.id, c.req.header("authorization"))
      : null;
    return c.json({
      document: parsed,
      writable: address.corpus === "product",
      cited: Boolean(cited) && !requestedVersion,
      graph,
    });
  });

  service.put("/documents", async (c) => {
    const body = await c.req.json<{ key?: string; raw?: string; predicate?: string; target?: string }>();
    const key = body.key || "";
    if (key.startsWith("documentation/projections/")) {
      return c.json({ error: "Projection objects are written by the projector." }, 403);
    }
    if (!isProductWrite(key)) {
      return c.json({ error: "Only product documents may be written." }, 403);
    }
    const address = parseKey(key);
    if (!address) return c.json({ error: "not a hub document" }, 400);
    scoped(c.req.header("authorization"), address.scope);
    let raw = body.raw;
    if (!raw) {
      const current = await lake.get(key);
      if (!current) return c.json({ error: "not found" }, 404);
      raw = current.body;
    }
    if (body.predicate && body.target) raw = applyLink(raw, body.predicate, body.target);
    const parsed = parseDocument(key, raw);
    if (!parsed) return c.json({ error: "write is not a hub document" }, 400);
    if (parsed.address.scope !== address.scope) throw httpError(403, "write leaves the product prefix");
    const versionId = await lake.put(key, raw);
    const projection = await requestProjection(settings, address.scope);
    return c.json({ key, versionId, document: parsed, projection });
  });

  service.get("/products/:id/graph/documents/:hubId", async (c) => {
    const productId = c.req.param("id");
    const hubId = decodeURIComponent(c.req.param("hubId"));
    scoped(c.req.header("authorization"), productId);
    const { weave } = await weaveFor(productId);
    const result = await readDocument(settings, weave, productId, hubId, c.req.header("authorization"));
    if (!result) return c.json({ error: "not found" }, 404);
    return c.json(result);
  });

  service.get("/products/:id/graph/structure/:hubId", async (c) => {
    const productId = c.req.param("id");
    scoped(c.req.header("authorization"), productId);
    const { weave } = await weaveFor(productId);
    const result = await readStructure(settings, weave, productId, decodeURIComponent(c.req.param("hubId")), c.req.header("authorization"));
    if (!result) return c.json({ error: "not found" }, 404);
    return c.json(result);
  });

  service.get("/products/:id/graph/neighborhood/:hubId", async (c) => {
    const productId = c.req.param("id");
    scoped(c.req.header("authorization"), productId);
    const { weave } = await weaveFor(productId);
    return c.json(await readNeighborhood(settings, weave, productId, decodeURIComponent(c.req.param("hubId")), c.req.header("authorization")));
  });

  service.get("/products/:id/graph/traverse/:hubId", async (c) => {
    const productId = c.req.param("id");
    const predicate = c.req.query("predicate") || "";
    if (!predicate) return c.json({ error: "predicate is required" }, 400);
    scoped(c.req.header("authorization"), productId);
    const { weave } = await weaveFor(productId);
    return c.json(
      await readTraverse(settings, weave, productId, decodeURIComponent(c.req.param("hubId")), predicate, c.req.header("authorization")),
    );
  });

  service.get("/products/:id/graph/foundation/:hubId", async (c) => {
    const productId = c.req.param("id");
    const predicate = c.req.query("predicate") || "";
    if (!predicate) return c.json({ error: "predicate is required" }, 400);
    scoped(c.req.header("authorization"), productId);
    const { weave } = await weaveFor(productId);
    return c.json(
      await readFoundationHop(settings, weave, productId, decodeURIComponent(c.req.param("hubId")), predicate, c.req.header("authorization")),
    );
  });

  service.get("/products/:id/graph/symbols/:hubId", async (c) => {
    const productId = c.req.param("id");
    scoped(c.req.header("authorization"), productId);
    const { weave } = await weaveFor(productId);
    const result = await readSymbol(settings, weave, productId, decodeURIComponent(c.req.param("hubId")), c.req.header("authorization"));
    if (!result) return c.json({ error: "not found" }, 404);
    return c.json(result);
  });

  service.get("/products/:id/graph/context/:hubId", async (c) => {
    const productId = c.req.param("id");
    scoped(c.req.header("authorization"), productId);
    const { weave } = await weaveFor(productId);
    const result = await readContext(settings, weave, productId, decodeURIComponent(c.req.param("hubId")), c.req.header("authorization"));
    if (!result) return c.json({ error: "not found" }, 404);
    return c.json(result);
  });

  service.get("/products/:id/coverage", async (c) => {
    const productId = c.req.param("id");
    scoped(c.req.header("authorization"), productId);
    const { weave } = await weaveFor(productId);
    return c.json(await readCoverage(settings, weave, productId, c.req.header("authorization")));
  });

  service.get("/products/:id/validation", async (c) => {
    const productId = c.req.param("id");
    scoped(c.req.header("authorization"), productId);
    const { weave } = await weaveFor(productId);
    return c.json(await readValidation(settings, weave, productId, c.req.header("authorization")));
  });

  service.get("/products/:id/search", async (c) => {
    const productId = c.req.param("id");
    scoped(c.req.header("authorization"), productId);
    const { weave } = await weaveFor(productId);
    return c.json(await readSearch(settings, weave, productId, c.req.query("q") || "", c.req.header("authorization")));
  });

  service.get("/products/:id/updates", async (c) => {
    const productId = c.req.param("id");
    scoped(c.req.header("authorization"), productId);
    const { weave } = await weaveFor(productId);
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
    scoped(c.req.header("authorization"), productId);
    return c.json(await requestProjection(settings, productId));
  });

  service.get("/products/:id/generation", async (c) => {
    const productId = c.req.param("id");
    scoped(c.req.header("authorization"), productId);
    const pointer = await readJson(lake, `documentation/projections/product/${productId}/current.json`);
    const { weave } = await weaveFor(productId);
    return c.json({
      productId,
      pin: weave.pin,
      pointer,
      documentCount: weave.documents.filter((doc) => doc.address.scope === productId).length,
      edgeCount: weave.edges.length,
      findingCount: weave.findings.length,
    });
  });

  return service;
}

async function citedVersion(lake: Lake, key: string): Promise<string | undefined> {
  const address = parseKey(key);
  if (!address || address.corpus !== "product") return undefined;
  const pointer = await readJson<{ generation?: number }>(lake, `documentation/projections/product/${address.scope}/current.json`);
  if (!pointer?.generation) return undefined;
  const manifest = await readJson<{ sources?: { key: string; versionId: string }[] }>(
    lake,
    `documentation/projections/product/${address.scope}/${pointer.generation}/manifest.json`,
  );
  return manifest?.sources?.find((item) => item.key === key)?.versionId;
}
