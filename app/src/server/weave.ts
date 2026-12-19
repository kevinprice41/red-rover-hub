import type { Coverage, Edge, Finding, LibraryDocument, ParsedDocument } from "../shared/model.js";
import { parseKey } from "./identity.js";
import type { Lake } from "./lake.js";
import { parseDocument, resolveToken } from "./parse.js";

export type Pin = {
  factoryRelease: string;
  platformRevision: string;
  name: string;
};

export type Weave = {
  documents: ParsedDocument[];
  byId: Map<string, ParsedDocument>;
  edges: Edge[];
  findings: Finding[];
  pin: Pin | null;
};

export async function loadDocuments(lake: Lake): Promise<ParsedDocument[]> {
  const keys = [
    ...(await lake.listKeys("documentation/foundation/")),
    ...(await lake.listKeys("documentation/products/")),
  ];
  const documents: ParsedDocument[] = [];
  for (const key of keys) {
    if (!parseKey(key)) continue;
    const object = await lake.get(key);
    if (!object) continue;
    const parsed = parseDocument(key, object.body, object.versionId);
    if (parsed) documents.push(parsed);
  }
  return documents;
}

export function productPin(documents: ParsedDocument[], productId: string): Pin | null {
  const product = documents.find(
    (doc) => doc.address.corpus === "product" && doc.address.scope === productId && doc.address.collection === "product",
  );
  if (!product) return null;
  return {
    factoryRelease: String(product.envelope.factoryRelease || ""),
    platformRevision: String(product.envelope.platformRevision || ""),
    name: String(product.envelope.name || productId),
  };
}

export function buildWeave(documents: ParsedDocument[], productId: string): Weave {
  const pin = productPin(documents, productId);
  const scoped = documents.filter((doc) => {
    if (doc.address.corpus === "product") return doc.address.scope === productId;
    if (!pin) return true;
    return doc.address.scope === pin.factoryRelease || doc.address.scope === pin.platformRevision;
  });
  const byId = new Map(scoped.map((doc) => [doc.id, doc]));
  const edges: Edge[] = [];
  const findings: Finding[] = [];

  for (const doc of scoped) {
    findings.push(...doc.findings);
    for (const edge of doc.edges) {
      const object = rewriteFoundation(edge.object, pin);
      const resolved = byId.has(object) || object.includes(".AC-") || /\.\d+$/.test(object.split(":").at(-1) || "");
      const next: Edge = {
        ...edge,
        object,
        resolved: edge.relation === "partOf" ? true : resolved || byId.has(object),
        targetNamespace: object.startsWith("doc:foundation:")
          ? object.split(":")[2] === pin?.platformRevision
            ? `platform-${pin?.platformRevision}`
            : `foundation-${pin?.factoryRelease}`
          : undefined,
      };
      if (!next.resolved && doc.address.corpus === "product") {
        findings.push({
          code: object.startsWith("doc:foundation:") ? "reference.foundation" : "reference.unresolved",
          subject: doc.id,
          statement: `${edge.relation} target ${object} is not in the lake.`,
        });
      }
      edges.push(next);
    }
  }

  return { documents: scoped, byId, edges, findings, pin };
}

function rewriteFoundation(object: string, pin: Pin | null): string {
  if (!pin || !object.startsWith("doc:foundation:")) return object;
  const local = object.split(":").at(-1) || "";
  if (local.startsWith("PLAT-")) return `doc:foundation:${pin.platformRevision}:${local}`;
  return `doc:foundation:${pin.factoryRelease}:${local}`;
}

export function libraryFor(weave: Weave, productId: string): Record<string, LibraryDocument[]> {
  const collections: Record<string, LibraryDocument[]> = {};
  for (const doc of weave.documents) {
    if (doc.address.corpus !== "product" || doc.address.scope !== productId) continue;
    const item: LibraryDocument = {
      key: doc.address.key,
      id: doc.id,
      localId: doc.address.localId,
      type: doc.address.className,
      name: String(doc.envelope.name || doc.address.localId),
      status: String(doc.envelope.status || "draft"),
      collection: doc.address.collection,
    };
    collections[doc.address.collection] ??= [];
    collections[doc.address.collection].push(item);
  }
  return collections;
}

export function neighborhood(weave: Weave, hubId: string, hops = 2, predicates?: Set<string>): Edge[] {
  const allowed = weave.edges.filter((edge) => edge.resolved && (!predicates || predicates.has(edge.relation)));
  const frontier = new Set([hubId]);
  const seen = new Set([hubId]);
  const collected: Edge[] = [];
  for (let hop = 0; hop < hops; hop += 1) {
    const next = new Set<string>();
    for (const edge of allowed) {
      if (frontier.has(edge.subject) || frontier.has(edge.object)) {
        collected.push(edge);
        for (const node of [edge.subject, edge.object]) {
          if (!seen.has(node)) {
            seen.add(node);
            next.add(node);
          }
        }
      }
    }
    frontier.clear();
    for (const node of next) frontier.add(node);
    if (!frontier.size) break;
  }
  const unique = new Map(collected.map((edge) => [`${edge.subject}|${edge.relation}|${edge.object}`, edge]));
  return [...unique.values()];
}

export function coverageOf(weave: Weave, productId: string): Coverage {
  const records = weave.documents.filter(
    (doc) => doc.address.corpus === "product" && doc.address.scope === productId,
  );
  const satisfies = new Set(weave.edges.filter((edge) => edge.relation === "satisfies").map((edge) => edge.object));
  const verifies = new Set(
    weave.edges
      .filter((edge) => edge.relation === "verifies")
      .map((edge) => edge.object.replace(/\.[A-Za-z0-9-]+$/, "")),
  );
  const conforms = new Set(weave.edges.filter((edge) => edge.relation === "conformsTo").map((edge) => edge.object));
  return {
    unmetRequirements: records
      .filter((doc) => doc.address.className === "Requirement" && doc.envelope.status === "approved" && !satisfies.has(doc.id))
      .map((doc) => doc.id),
    unverifiedRequirements: records
      .filter((doc) => doc.address.className === "Requirement" && doc.envelope.status === "approved" && !verifies.has(doc.id))
      .map((doc) => doc.id),
    unappliedDecisions: weave.documents
      .filter((doc) => doc.address.className === "PlatformDecision" && !conforms.has(doc.id))
      .map((doc) => doc.id),
    digestMismatches: weave.findings.filter((finding) => finding.code === "code.digest"),
  };
}

export function searchWeave(weave: Weave, query: string): { id: string; name: string; snippet: string }[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return weave.documents
    .filter((doc) => `${doc.envelope.name || ""} ${doc.body} ${doc.id}`.toLowerCase().includes(needle))
    .slice(0, 20)
    .map((doc) => ({
      id: doc.id,
      name: String(doc.envelope.name || doc.address.localId),
      snippet: doc.body.replace(/\s+/g, " ").slice(0, 180),
    }));
}

export function expandId(productId: string, id: string): string {
  if (id.startsWith("doc:")) return id;
  return resolveToken("product", productId, id);
}
