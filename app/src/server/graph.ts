import { TRACE_PREDICATES, type Coverage, type GraphSource } from "../shared/model.js";
import type { Settings } from "./config.js";
import { coverageOf, expandId, neighborhood, searchWeave, type Weave } from "./weave.js";

export type GraphRead = {
  source: GraphSource;
  projectionVersion?: number;
  generation?: number;
  gatewayError?: string;
};

type GatewayResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; error: string }
  | null;

async function gatewayCall(
  settings: Settings,
  tool: string,
  args: Record<string, unknown>,
  authorization?: string,
): Promise<GatewayResult> {
  if (!settings.gatewayUrl) return null;
  try {
    const response = await fetch(`${settings.gatewayUrl}/v1/tools/${tool}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(authorization ? { authorization } : {}),
      },
      body: JSON.stringify(args),
    });
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const detail = typeof body.detail === "string" ? body.detail : `${response.status} ${tool}`;
      return { ok: false, error: detail };
    }
    return { ok: true, body };
  } catch (reason) {
    return { ok: false, error: reason instanceof Error ? reason.message : String(reason) };
  }
}

function draftFallback<T extends Record<string, unknown>>(payload: T, remote: GatewayResult) {
  if (remote && !remote.ok) return { ...payload, gatewayError: remote.error };
  return payload;
}

export async function gatewayReady(settings: Settings): Promise<boolean> {
  if (!settings.gatewayUrl) return false;
  try {
    const response = await fetch(`${settings.gatewayUrl}/readyz`);
    return response.ok;
  } catch {
    return false;
  }
}

export async function readDocument(
  settings: Settings,
  weave: Weave,
  productId: string,
  hubId: string,
  authorization?: string,
) {
  const remote = await gatewayCall(
    settings,
    "get_document",
    { productId, id: hubId, includeBody: true },
    authorization,
  );
  if (remote?.ok) {
    return { source: "gateway" as const, ...remote.body };
  }
  const doc = weave.byId.get(expandId(productId, hubId));
  if (!doc) return null;
  return draftFallback(
    {
      source: "draft" as const,
      record: {
        id: doc.id,
        type: doc.address.className,
        name: doc.envelope.name,
        status: doc.envelope.status,
        ...Object.fromEntries(Object.entries(doc.tables)),
        anchor: { key: doc.address.key, versionId: doc.versionId, contentHash: doc.contentHash },
      },
      body: doc.raw,
    },
    remote,
  );
}

export async function readNeighborhood(
  settings: Settings,
  weave: Weave,
  productId: string,
  hubId: string,
  authorization?: string,
) {
  const remote = await gatewayCall(
    settings,
    "get_neighborhood",
    { productId, id: hubId, hops: 2, predicates: [...TRACE_PREDICATES] },
    authorization,
  );
  if (remote?.ok) return { source: "gateway" as const, ...remote.body };
  return draftFallback(
    {
      source: "draft" as const,
      id: expandId(productId, hubId),
      hops: 2,
      edges: neighborhood(weave, expandId(productId, hubId), 2, new Set(TRACE_PREDICATES)),
    },
    remote,
  );
}

type GraphEdge = {
  subject: string;
  relation: string;
  object: string;
  resolved?: boolean;
  targetNamespace?: string;
};

type GraphNode = {
  id: string;
  localId: string;
  type: string;
  name: string;
  key?: string;
  corpus: "product" | "foundation" | "child";
};

function localIdOf(id: string) {
  return id.split(":").at(-1) || id;
}

function uniqueEdges(edges: GraphEdge[]) {
  const seen = new Map<string, GraphEdge>();
  for (const edge of edges) {
    if (!TRACE_PREDICATES.includes(edge.relation as (typeof TRACE_PREDICATES)[number])) continue;
    seen.set(`${edge.subject}|${edge.relation}|${edge.object}`, edge);
  }
  return [...seen.values()];
}

function nodesForGraph(weave: Weave, productId: string, edges: GraphEdge[]): GraphNode[] {
  const nodes = new Map<string, GraphNode>();
  for (const doc of weave.documents) {
    if (doc.address.corpus !== "product" || doc.address.scope !== productId) continue;
    if (doc.address.className === "Product") continue;
    nodes.set(doc.id, {
      id: doc.id,
      localId: doc.address.localId,
      type: doc.address.className,
      name: String(doc.envelope.name || doc.address.localId),
      key: doc.address.key,
      corpus: "product",
    });
  }
  for (const edge of edges) {
    for (const id of [edge.subject, edge.object]) {
      if (nodes.has(id)) continue;
      const doc = weave.byId.get(id);
      if (doc) {
        nodes.set(id, {
          id,
          localId: doc.address.localId,
          type: doc.address.className,
          name: String(doc.envelope.name || doc.address.localId),
          key: doc.address.key,
          corpus: doc.address.corpus === "foundation" ? "foundation" : "product",
        });
        continue;
      }
      const parentId = id.replace(/\.[A-Za-z0-9-]+$/, "");
      const parent = weave.byId.get(parentId);
      nodes.set(id, {
        id,
        localId: localIdOf(id),
        type: parent ? "Acceptance" : "Record",
        name: parent ? `${parent.address.localId} ${localIdOf(id).split(".").at(-1)}` : localIdOf(id),
        key: parent?.address.key,
        corpus: id.includes(":foundation:") ? "foundation" : parent ? "child" : "product",
      });
    }
  }
  return [...nodes.values()].sort((left, right) => left.localId.localeCompare(right.localId));
}

function draftProductGraph(weave: Weave, productId: string) {
  const productIds = new Set(
    weave.documents
      .filter((doc) => doc.address.corpus === "product" && doc.address.scope === productId)
      .map((doc) => doc.id),
  );
  const edges = uniqueEdges(
    weave.edges.filter((edge) => {
      if (!edge.resolved) return false;
      return (
        productIds.has(edge.subject) ||
        productIds.has(edge.object) ||
        [...productIds].some((id) => edge.object.startsWith(`${id}.`))
      );
    }),
  );
  return { nodes: nodesForGraph(weave, productId, edges), edges };
}

export async function readProductGraph(
  settings: Settings,
  weave: Weave,
  productId: string,
  authorization?: string,
) {
  const productIds = weave.documents
    .filter((doc) => doc.address.corpus === "product" && doc.address.scope === productId)
    .map((doc) => doc.id);
  if (settings.gatewayUrl && productIds.length) {
    const collected: GraphEdge[] = [];
    let gatewayError: string | undefined;
    for (const id of productIds) {
      const remote = await gatewayCall(
        settings,
        "get_neighborhood",
        { productId, id, hops: 1, predicates: [...TRACE_PREDICATES] },
        authorization,
      );
      if (!remote?.ok) {
        gatewayError = remote && !remote.ok ? remote.error : "gateway unavailable";
        break;
      }
      collected.push(...(((remote.body.edges as GraphEdge[]) || []) as GraphEdge[]));
    }
    if (!gatewayError) {
      const edges = uniqueEdges(collected);
      return { source: "gateway" as const, productId, nodes: nodesForGraph(weave, productId, edges), edges };
    }
    return {
      source: "draft" as const,
      productId,
      gatewayError,
      ...draftProductGraph(weave, productId),
    };
  }
  return { source: "draft" as const, productId, ...draftProductGraph(weave, productId) };
}

export async function readCoverage(
  settings: Settings,
  weave: Weave,
  productId: string,
  authorization?: string,
): Promise<Coverage & GraphRead> {
  const remote = await gatewayCall(settings, "coverage", { productId }, authorization);
  if (remote?.ok) {
    const body = remote.body;
    return {
      source: "gateway",
      unmetRequirements: (body.unmetRequirements as string[]) || [],
      unverifiedRequirements: (body.unverifiedRequirements as string[]) || [],
      unappliedDecisions: (body.unappliedDecisions as string[]) || [],
      digestMismatches: (body.digestMismatches as Coverage["digestMismatches"]) || [],
      projectionVersion: body.projectionVersion as number | undefined,
    };
  }
  return draftFallback({ source: "draft" as const, ...coverageOf(weave, productId) }, remote);
}

export async function readValidation(
  settings: Settings,
  weave: Weave,
  productId: string,
  authorization?: string,
) {
  const remote = await gatewayCall(settings, "get_validation", { productId }, authorization);
  if (remote?.ok) return { source: "gateway" as const, ...remote.body };
  return draftFallback(
    {
      source: "draft" as const,
      manifestFindings: weave.findings,
      findings: [],
      validation: null,
      derived: "pending",
    },
    remote,
  );
}

export async function readSearch(
  settings: Settings,
  weave: Weave,
  productId: string,
  query: string,
  authorization?: string,
) {
  const remote = await gatewayCall(settings, "search", { productId, query }, authorization);
  if (remote?.ok) return { source: "gateway" as const, hits: remote.body.hits || [] };
  return draftFallback({ source: "draft" as const, hits: searchWeave(weave, query) }, remote);
}

export async function readFoundationHop(
  settings: Settings,
  weave: Weave,
  productId: string,
  hubId: string,
  predicate: string,
  authorization?: string,
) {
  const remote = await gatewayCall(
    settings,
    "continue_in_foundation",
    { productId, id: hubId, predicate },
    authorization,
  );
  if (remote?.ok) return { source: "gateway" as const, ...remote.body };
  const start = expandId(productId, hubId);
  const edges = weave.edges.filter((edge) => edge.subject === start && edge.relation === predicate);
  return draftFallback(
    {
      source: "draft" as const,
      id: start,
      targets: edges.map((edge) => {
        const doc = weave.byId.get(edge.object);
        return {
          edge,
          record: doc
            ? {
                id: doc.id,
                type: doc.address.className,
                name: doc.envelope.name,
                anchor: { key: doc.address.key, versionId: doc.versionId },
              }
            : null,
        };
      }),
    },
    remote,
  );
}

export async function readStructure(
  settings: Settings,
  weave: Weave,
  productId: string,
  hubId: string,
  authorization?: string,
) {
  const remote = await gatewayCall(settings, "get_structure", { productId, id: hubId }, authorization);
  if (remote?.ok) return { source: "gateway" as const, ...remote.body };
  const doc = weave.byId.get(expandId(productId, hubId));
  if (!doc) return null;
  return draftFallback({ source: "draft" as const, id: doc.id, tables: doc.tables }, remote);
}

export async function readTraverse(
  settings: Settings,
  weave: Weave,
  productId: string,
  hubId: string,
  predicate: string,
  authorization?: string,
) {
  const remote = await gatewayCall(
    settings,
    "traverse",
    { productId, id: hubId, predicate, transitive: predicate === "dependsOn" },
    authorization,
  );
  if (remote?.ok) return { source: "gateway" as const, ...remote.body };
  const start = expandId(productId, hubId);
  const hops = predicate === "dependsOn" ? 8 : 1;
  return draftFallback(
    {
      source: "draft" as const,
      id: start,
      predicate,
      edges: neighborhood(weave, start, hops, new Set([predicate])),
    },
    remote,
  );
}

export async function readSymbol(
  settings: Settings,
  weave: Weave,
  productId: string,
  hubId: string,
  authorization?: string,
) {
  const remote = await gatewayCall(settings, "get_symbol", { productId, id: hubId }, authorization);
  if (remote?.ok) return { source: "gateway" as const, ...remote.body };
  const doc = weave.byId.get(expandId(productId, hubId));
  if (!doc) return null;
  const edges = doc.edges.filter((edge) => edge.relation === "implements");
  return draftFallback(
    {
      source: "draft" as const,
      record: { id: doc.id, type: doc.address.className, name: doc.envelope.name, revision: doc.envelope.revision },
      implements: edges,
      revision: doc.envelope.revision,
    },
    remote,
  );
}

export async function readContext(
  settings: Settings,
  weave: Weave,
  productId: string,
  hubId: string,
  authorization?: string,
) {
  const remote = await gatewayCall(
    settings,
    "get_context",
    { productId, id: hubId, includeBody: false },
    authorization,
  );
  if (remote?.ok) return { source: "gateway" as const, ...remote.body };
  const doc = weave.byId.get(expandId(productId, hubId));
  if (!doc) return null;
  const edges = neighborhood(weave, doc.id, 1, new Set(TRACE_PREDICATES)).filter((edge) => edge.subject === doc.id);
  const context: Record<string, unknown> = {
    "@id": doc.id,
    "@type": doc.address.className,
    name: doc.envelope.name,
    anchor: { key: doc.address.key, versionId: doc.versionId },
  };
  for (const edge of edges) {
    const list = (context[edge.relation] as string[] | undefined) || [];
    list.push(edge.object);
    context[edge.relation] = list;
  }
  return draftFallback({ source: "draft" as const, ...context }, remote);
}

export async function requestProjection(settings: Settings, productId: string) {
  if (!settings.projectorUrl) {
    return { requested: false, reason: "PROJECTOR_URL is unset. The lake write is stored. Projection waits for the change feed." };
  }
  const response = await fetch(`${settings.projectorUrl}/project?productId=${encodeURIComponent(productId)}`, { method: "POST" });
  const body = await response.json().catch(() => ({}));
  return { requested: response.ok, productId, status: response.status, body };
}
