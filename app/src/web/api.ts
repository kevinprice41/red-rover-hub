function authHeaders(): Record<string, string> {
  const token = sessionStorage.getItem("rr.token") || "";
  return token ? { authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...authHeaders(),
      ...(init?.headers || {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((body as { error?: string }).error || `${response.status} ${path}`);
  }
  return body as T;
}

export const api = {
  session: () => request<Session>("/v1/status"),
  products: () => request<{ products: ProductSummary[] }>("/v1/products"),
  library: (productId: string) => request<Library>(`/v1/products/${productId}`),
  document: (key: string, productId?: string) =>
    request<{ document: HubDocument; writable: boolean; cited?: boolean; graph?: GraphDocument | null }>(
      `/v1/documents?key=${encodeURIComponent(key)}${productId ? `&productId=${encodeURIComponent(productId)}` : ""}`,
    ),
  save: (payload: { key: string; raw?: string; predicate?: string; target?: string }) =>
    request("/v1/documents", { method: "PUT", body: JSON.stringify(payload) }),
  graph: (productId: string) => request<ProductGraph>(`/v1/products/${productId}/graph`),
  neighborhood: (productId: string, hubId: string) =>
    request<Neighborhood>(`/v1/products/${productId}/graph/neighborhood/${encodeURIComponent(hubId)}`),
  foundation: (productId: string, hubId: string, predicate: string) =>
    request<FoundationHop>(
      `/v1/products/${productId}/graph/foundation/${encodeURIComponent(hubId)}?predicate=${encodeURIComponent(predicate)}`,
    ),
  coverage: (productId: string) => request<Coverage>(`/v1/products/${productId}/coverage`),
  validation: (productId: string) => request<Validation>(`/v1/products/${productId}/validation`),
  search: (productId: string, q: string) =>
    request<{ source: string; hits: { id: string; name?: string; snippet?: string }[] }>(
      `/v1/products/${productId}/search?q=${encodeURIComponent(q)}`,
    ),
  updates: (productId: string) => request<Updates>(`/v1/products/${productId}/updates`),
  generation: (productId: string) => request<Generation>(`/v1/products/${productId}/generation`),
  project: (productId: string) => request(`/v1/products/${productId}/project`, { method: "POST" }),
  docs: () => request<{ pages: string[] }>("/api/docs"),
  docPage: async (page: string) => {
    const response = await fetch(`/api/docs/${page}`, { headers: authHeaders() });
    if (!response.ok) throw new Error("documentation page missing");
    return response.text();
  },
};

export type Session = {
  environmentId: string;
  lake: string;
  gateway: boolean;
  projector: boolean;
  products: string[];
};

export type ProductSummary = {
  id: string;
  pin: { factoryRelease: string; platformRevision: string; clientId?: string; industryId?: string; name: string } | null;
  pointer: Record<string, unknown> | null;
};

export type Library = {
  productId: string;
  pin: ProductSummary["pin"];
  pointer: Record<string, unknown> | null;
  collections: Record<string, { key: string; id: string; localId: string; type: string; name: string; status: string }[]>;
  foundation: { key: string; id: string; localId: string; type: string; name: string; collection: string; scope: string }[];
};

export type HubDocument = {
  id: string;
  address: { key: string; collection: string; className: string; corpus: string; scope: string; localId: string };
  envelope: Record<string, unknown>;
  body: string;
  raw: string;
  tables: Record<string, Record<string, string>[]>;
  edges: { subject: string; relation: string; object: string; resolved: boolean }[];
  findings: { code: string; statement: string }[];
  versionId: string;
};

export type ProductGraph = {
  source: string;
  productId: string;
  gatewayError?: string;
  nodes: {
    id: string;
    localId: string;
    type: string;
    name: string;
    key?: string;
    corpus: "product" | "foundation" | "child";
  }[];
  edges: { subject: string; relation: string; object: string; resolved?: boolean }[];
};

export type Neighborhood = {
  source: string;
  id: string;
  hops: number;
  gatewayError?: string;
  edges: { subject: string; relation: string; object: string; resolved?: boolean; targetNamespace?: string }[];
};

export type GraphDocument = {
  source: string;
  gatewayError?: string;
  record?: Record<string, unknown>;
  body?: string;
};

export type FoundationHop = {
  source: string;
  id: string;
  gatewayError?: string;
  targets: { edge: Neighborhood["edges"][number]; record: { id?: string; name?: string; type?: string } | null }[];
};

export type Coverage = {
  source: string;
  unmetRequirements: string[];
  unverifiedRequirements: string[];
  unappliedDecisions: string[];
  digestMismatches: { code: string; statement: string }[];
  gatewayError?: string;
};

export type Validation = {
  source: string;
  derived: string;
  manifestFindings: { code: string; subject: string; statement: string }[];
  findings: { code: string; statement: string }[];
};

export type Updates = {
  source: string;
  items: {
    id: string;
    kind: string;
    title: string;
    statement: string;
    ownerKey?: string;
    ownerId?: string;
    predicate?: string;
    target?: string;
  }[];
};

export type Generation = {
  productId: string;
  pin: ProductSummary["pin"];
  pointer: Record<string, unknown> | null;
  documentCount: number;
  edgeCount: number;
  findingCount: number;
};
