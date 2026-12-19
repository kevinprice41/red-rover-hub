import { useEffect, useMemo, useState } from "react";
import {
  api,
  type Coverage,
  type FoundationHop,
  type Generation,
  type GraphDocument,
  type HubDocument,
  type Library,
  type Neighborhood,
  type Session,
  type Updates,
  type Validation,
} from "./api";

const FOUNDATION_HOPS = new Set(["conformsTo", "runsOn", "extends", "constrainedBy"]);

type Route =
  | { name: "library" }
  | { name: "document"; key: string }
  | { name: "graph" }
  | { name: "coverage" }
  | { name: "updates" }
  | { name: "generation" }
  | { name: "design"; page: string };

export function App() {
  const [route, setRoute] = useState<Route>(parseRoute());
  const [session, setSession] = useState<Session | null>(null);
  const [productId, setProductId] = useState("intake-recovery");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onHash = () => setRoute(parseRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    api
      .session()
      .then((next) => {
        setSession(next);
        if (next.products.length && !next.products.includes(productId)) {
          setProductId(next.products[0]);
        }
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason)));
  }, [productId]);

  useEffect(() => {
    const current = parseRoute();
    if (current.name !== "document") return;
    const owner = productFromKey(current.key);
    if (owner && owner !== productId) setProductId(owner);
  }, [route, productId]);

  return (
    <div className="shell">
      <header className="nav">
        <a className="brand" href="#/library">
          <b>Red Rover</b>
          <small>Service validator</small>
        </a>
        <nav className="nav-links">
          <a href="#/library" aria-current={route.name === "library" ? "page" : undefined}>Library</a>
          <a href="#/graph" aria-current={route.name === "graph" ? "page" : undefined}>Graph</a>
          <a href="#/coverage" aria-current={route.name === "coverage" ? "page" : undefined}>Coverage</a>
          <a href="#/updates" aria-current={route.name === "updates" ? "page" : undefined}>Updates</a>
          <a href="#/generation" aria-current={route.name === "generation" ? "page" : undefined}>Generation</a>
          <a href="#/design/README.md" aria-current={route.name === "design" ? "page" : undefined}>Design</a>
        </nav>
        <label className="product-pick">
          Product
          <select
            value={productId}
            onChange={(event) => {
              const next = event.target.value;
              setProductId(next);
              if (route.name === "document") {
                const owner = productFromKey(route.key);
                if (owner && owner !== next) window.location.hash = "#/library";
              }
            }}
          >
            {(session?.products || [productId]).map((id) => (
              <option key={id} value={id}>{id}</option>
            ))}
          </select>
        </label>
      </header>
      <div className="status-bar">
        <span>Service · /v1</span>
        <span>Lake · {session?.lake || "…"}</span>
        <span>Graph · {session?.gateway ? "gateway" : "draft weave"}</span>
        <span>Projector · {session?.projector ? "configured" : "local lake only"}</span>
        <span>{session?.environmentId}</span>
      </div>
      <main className="page">
        {error ? <p className="banner">{error}</p> : null}
        {route.name === "library" ? <LibraryPage productId={productId} onError={setError} /> : null}
        {route.name === "document" ? <DocumentPage productId={productId} docKey={route.key} onError={setError} /> : null}
        {route.name === "graph" ? <GraphPage productId={productId} onError={setError} /> : null}
        {route.name === "coverage" ? <CoveragePage productId={productId} onError={setError} /> : null}
        {route.name === "updates" ? <UpdatesPage productId={productId} onError={setError} /> : null}
        {route.name === "generation" ? <GenerationPage productId={productId} onError={setError} /> : null}
        {route.name === "design" ? <DesignPage page={route.page} onError={setError} /> : null}
      </main>
    </div>
  );
}

function LibraryPage({ productId, onError }: { productId: string; onError: (value: string | null) => void }) {
  const [library, setLibrary] = useState<Library | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<{ id: string; name?: string; key?: string }[]>([]);

  useEffect(() => {
    onError(null);
    setQuery("");
    setHits([]);
    api.library(productId).then(setLibrary).catch((reason: unknown) => onError(String(reason)));
  }, [productId, onError]);

  return (
    <>
      <p className="kicker">Document store</p>
      <h1>{library?.pin?.name || productId}</h1>
      <p className="lede">
        Factory {library?.pin?.factoryRelease || "—"} · platform {library?.pin?.platformRevision || "—"} ·
        generation {String(library?.pointer?.generation || "unpublished")}
      </p>
      <form
        className="search"
        onSubmit={(event) => {
          event.preventDefault();
          api.search(productId, query).then((result) => {
            const keys = documentKeys(library);
            const names = documentNames(library);
            setHits(result.hits.map((hit) => ({ ...hit, key: keys.get(hit.id), name: hit.name || names.get(hit.id) })));
          }).catch((reason: unknown) => onError(String(reason)));
        }}
      >
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search prose and ids" />
        <button type="submit">Search</button>
      </form>
      {hits.length ? (
        <ul className="hits">
          {hits.map((hit) => (
            <li key={hit.id}>
              {hit.key ? (
                <a href={`#/document/${encodeURIComponent(hit.key)}`}>{hit.id} · {hit.name || short(hit.id)}</a>
              ) : (
                <span>{hit.id} · {hit.name || short(hit.id)}</span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="collections">
        {Object.entries(library?.collections || {}).map(([collection, docs]) => (
          <section key={collection} className="card">
            <h2>{collection}</h2>
            <ul>
              {docs.map((doc) => (
                <li key={doc.key}>
                  <a href={`#/document/${encodeURIComponent(doc.key)}`}>
                    <b>{doc.localId}</b> {doc.name}
                  </a>
                  <span className={`pill ${doc.status}`}>{doc.status}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <section className="card">
        <h2>Foundation</h2>
        <ul className="foundation-list">
          {(library?.foundation || []).map((doc) => (
            <li key={doc.key}>
              <a href={`#/document/${encodeURIComponent(doc.key)}`}>
                {doc.localId} · {doc.name}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function DocumentPage({
  productId,
  docKey,
  onError,
}: {
  productId: string;
  docKey: string;
  onError: (value: string | null) => void;
}) {
  const [document, setDocument] = useState<HubDocument | null>(null);
  const [writable, setWritable] = useState(false);
  const [raw, setRaw] = useState("");
  const [neighborhood, setNeighborhood] = useState<Neighborhood | null>(null);
  const [graph, setGraph] = useState<GraphDocument | null>(null);
  const [cited, setCited] = useState(false);
  const [hops, setHops] = useState<FoundationHop[]>([]);
  const [saving, setSaving] = useState(false);

  const scopedProduct = productFromKey(docKey) || productId;

  const load = () => {
    onError(null);
    return api
      .document(docKey, scopedProduct)
      .then((result) => {
        setDocument(result.document);
        setWritable(result.writable);
        setRaw(result.document.raw);
        setGraph(result.graph || null);
        setCited(Boolean(result.cited));
        return api.neighborhood(scopedProduct, result.document.id).then((walk) => ({ result, walk }));
      })
      .then(async ({ result, walk }) => {
        setNeighborhood(walk);
        const predicates = [...new Set((walk.edges || [])
          .filter((edge) => edge.subject === result.document.id && FOUNDATION_HOPS.has(edge.relation))
          .map((edge) => edge.relation))];
        const next = await Promise.all(predicates.map((predicate) => api.foundation(scopedProduct, result.document.id, predicate)));
        setHops(next);
      })
      .catch((reason: unknown) => onError(String(reason)));
  };

  useEffect(() => {
    void load();
  }, [docKey, scopedProduct, onError]);

  if (!document) return <p>Loading document…</p>;

  return (
    <>
      <p className="kicker">{document.address.className}</p>
      <h1>{String(document.envelope.name || document.address.localId)}</h1>
      <p className="lede">
        {document.id} · version {document.versionId}
        {cited ? " · cited by the published generation" : ""}
        {graph?.source ? ` · graph ${graph.source}` : ""}
      </p>
      <div className="split">
        <section className="card">
          <h2>Document</h2>
          {writable ? (
            <textarea value={raw} onChange={(event) => setRaw(event.target.value)} rows={28} />
          ) : (
            <pre>{document.raw}</pre>
          )}
          {writable ? (
            <button
              disabled={saving}
              onClick={() => {
                setSaving(true);
                api
                  .save({ key: docKey, raw })
                  .then(() => load())
                  .catch((reason: unknown) => onError(String(reason)))
                  .finally(() => setSaving(false));
              }}
            >
              Save new version
            </button>
          ) : (
            <p className="muted">Foundation documents are read-only in the service.</p>
          )}
        </section>
        <section className="card">
          <h2>Weave · {neighborhood?.source || graph?.source || "…"}</h2>
          {neighborhood?.gatewayError ? <p className="muted">Gateway: {neighborhood.gatewayError}. Showing the draft weave.</p> : null}
          <EdgeList edges={neighborhood?.edges || document.edges} />
          {hops.map((hop) => (
            <div key={hop.id + hop.targets.map((item) => item.edge.relation).join()}>
              <h3>Foundation · {hop.source}</h3>
              <ul>
                {hop.targets.map((target) => (
                  <li key={`${target.edge.relation}-${target.edge.object}`}>
                    <code>{short(target.edge.object)}</code>
                    <span>{String(target.record?.name || target.record?.type || "unresolved")}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {Object.entries(document.tables).map(([name, rows]) => (
            <div key={name}>
              <h3>{name}</h3>
              <Table rows={rows} />
            </div>
          ))}
          {document.findings.length ? (
            <ul>
              {document.findings.map((finding) => (
                <li key={finding.code + finding.statement}>{finding.code}: {finding.statement}</li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    </>
  );
}

function GraphPage({ productId, onError }: { productId: string; onError: (value: string | null) => void }) {
  const defaultId = productId === "store-pickup" ? "REQ-02" : "OP-resumeDraft";
  const [hubId, setHubId] = useState(`doc:product:${productId}:${defaultId}`);
  const [neighborhood, setNeighborhood] = useState<Neighborhood | null>(null);

  const walk = (id: string) => {
    onError(null);
    api.neighborhood(productId, id).then(setNeighborhood).catch((reason: unknown) => onError(String(reason)));
  };

  useEffect(() => {
    const next = `doc:product:${productId}:${productId === "store-pickup" ? "REQ-02" : "OP-resumeDraft"}`;
    setHubId(next);
    walk(next);
  }, [productId]);

  return (
    <>
      <p className="kicker">Semantic gateway</p>
      <h1>Typed neighborhood</h1>
      <p className="lede">Walks send the factory vocabulary. Co-occurrence is not the traceability graph.</p>
      <form
        className="search"
        onSubmit={(event) => {
          event.preventDefault();
          walk(hubId);
        }}
      >
        <input value={hubId} onChange={(event) => setHubId(event.target.value)} />
        <button type="submit">Walk</button>
      </form>
      {neighborhood ? (
        <section className="card">
          <h2>{neighborhood.id} · {neighborhood.source}</h2>
          {neighborhood.gatewayError ? <p className="muted">Gateway: {neighborhood.gatewayError}. Showing the draft weave.</p> : null}
          <EdgeList edges={neighborhood.edges} />
        </section>
      ) : null}
    </>
  );
}

function CoveragePage({ productId, onError }: { productId: string; onError: (value: string | null) => void }) {
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const [validation, setValidation] = useState<Validation | null>(null);
  useEffect(() => {
    Promise.all([api.coverage(productId), api.validation(productId)])
      .then(([nextCoverage, nextValidation]) => {
        setCoverage(nextCoverage);
        setValidation(nextValidation);
      })
      .catch((reason: unknown) => onError(String(reason)));
  }, [productId, onError]);
  return (
    <>
      <p className="kicker">Coverage · {coverage?.source}</p>
      <h1>What the generation still owes</h1>
      <div className="collections">
        <CountCard title="Unmet requirements" items={coverage?.unmetRequirements || []} />
        <CountCard title="Unverified requirements" items={coverage?.unverifiedRequirements || []} />
        <CountCard title="Unapplied decisions" items={coverage?.unappliedDecisions || []} />
      </div>
      <section className="card">
        <h2>Validation · derived {validation?.derived}</h2>
        <ul>
          {(validation?.manifestFindings || []).map((finding) => (
            <li key={finding.code + finding.subject}>{finding.code} · {finding.statement}</li>
          ))}
        </ul>
      </section>
    </>
  );
}

function UpdatesPage({ productId, onError }: { productId: string; onError: (value: string | null) => void }) {
  const [updates, setUpdates] = useState<Updates | null>(null);
  const reload = () => api.updates(productId).then(setUpdates).catch((reason: unknown) => onError(String(reason)));
  useEffect(() => {
    reload();
  }, [productId]);
  return (
    <>
      <p className="kicker">Knowledge updates · {updates?.source}</p>
      <h1>Edit the document that owns the fact</h1>
      <p className="lede">A save writes Markdown. The projector writes the edge.</p>
      <div className="stack">
        {(updates?.items || []).map((item) => (
          <article key={item.id} className="card">
            <h2>{item.title}</h2>
            <p>{item.statement}</p>
            <div className="row">
              {item.ownerKey ? <a href={`#/document/${encodeURIComponent(item.ownerKey)}`}>Open {item.ownerId}</a> : null}
              {item.ownerKey && item.predicate && item.target ? (
                <button
                  onClick={() => {
                    api
                      .save({ key: item.ownerKey!, predicate: item.predicate, target: item.target })
                      .then(() => reload())
                      .catch((reason: unknown) => onError(String(reason)));
                  }}
                >
                  Add {item.predicate} {item.target}
                </button>
              ) : null}
            </div>
          </article>
        ))}
        {updates && updates.items.length === 0 ? <p>No open update items on this generation.</p> : null}
      </div>
    </>
  );
}

function GenerationPage({ productId, onError }: { productId: string; onError: (value: string | null) => void }) {
  const [generation, setGeneration] = useState<Generation | null>(null);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    api.generation(productId).then(setGeneration).catch((reason: unknown) => onError(String(reason)));
  }, [productId, onError]);
  return (
    <>
      <p className="kicker">Generation pointer</p>
      <h1>{generation?.pointer ? `Generation ${String(generation.pointer.generation)}` : "Unpublished lake"}</h1>
      <section className="card">
        <pre>{JSON.stringify(generation, null, 2)}</pre>
        <button
          onClick={() => {
            api.project(productId).then((result) => setNote(JSON.stringify(result))).catch((reason: unknown) => onError(String(reason)));
          }}
        >
          Request projection
        </button>
        {note ? <p className="muted">{note}</p> : null}
      </section>
    </>
  );
}

function DesignPage({ page, onError }: { page: string; onError: (value: string | null) => void }) {
  const [pages, setPages] = useState<string[]>([]);
  const [body, setBody] = useState("");
  useEffect(() => {
    api.docs().then((result) => setPages(result.pages)).catch((reason: unknown) => onError(String(reason)));
  }, [onError]);
  useEffect(() => {
    api.docPage(page).then(setBody).catch((reason: unknown) => onError(String(reason)));
  }, [page, onError]);
  const html = useMemo(() => renderMarkdown(body, page), [body, page]);
  return (
    <div className="design">
      <aside>
        {pages.map((item) => (
          <a key={item} href={`#/design/${item}`} aria-current={item === page ? "page" : undefined}>{item}</a>
        ))}
      </aside>
      <article className="prose" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

function EdgeList({ edges }: { edges: { subject: string; relation: string; object: string; resolved?: boolean }[] }) {
  return (
    <ul className="edges">
      {edges.map((edge) => (
        <li key={`${edge.subject}-${edge.relation}-${edge.object}`}>
          <code>{short(edge.subject)}</code>
          <span>{edge.relation}</span>
          <code>{short(edge.object)}</code>
          {edge.resolved === false ? <em>unresolved</em> : null}
        </li>
      ))}
    </ul>
  );
}

function Table({ rows }: { rows: Record<string, string>[] }) {
  if (!rows.length) return null;
  const headers = Object.keys(rows[0]);
  return (
    <table>
      <thead>
        <tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>{headers.map((header) => <td key={header}>{row[header]}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

function CountCard({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      <p className="count">{items.length}</p>
      <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </section>
  );
}

function productFromKey(key: string): string | null {
  const match = key.match(/^documentation\/products\/([^/]+)\//);
  return match ? match[1] : null;
}

function parseRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, "");
  const [name, ...rest] = hash.split("/");
  if (name === "document") return { name: "document", key: decodeURIComponent(rest.join("/")) };
  if (name === "design") return { name: "design", page: rest.join("/") || "README.md" };
  if (name === "graph" || name === "coverage" || name === "updates" || name === "generation") return { name };
  return { name: "library" };
}

function short(id: string) {
  return id.split(":").at(-1) || id;
}

function documentKeys(library: Library | null) {
  const keys = new Map<string, string>();
  if (!library) return keys;
  for (const docs of Object.values(library.collections || {})) {
    for (const doc of docs) keys.set(doc.id, doc.key);
  }
  for (const doc of library.foundation || []) keys.set(doc.id, doc.key);
  return keys;
}

function documentNames(library: Library | null) {
  const names = new Map<string, string>();
  if (!library) return names;
  for (const docs of Object.values(library.collections || {})) {
    for (const doc of docs) names.set(doc.id, doc.name);
  }
  for (const doc of library.foundation || []) names.set(doc.id, doc.name);
  return names;
}

function resolveDocPath(page: string, href: string) {
  if (href.startsWith("http") || href.startsWith("#") || href.startsWith("/")) return href;
  const base = page.includes("/") ? page.slice(0, page.lastIndexOf("/") + 1) : "";
  const parts = `${base}${href}`.split("/");
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") resolved.pop();
    else resolved.push(part);
  }
  return resolved.join("/");
}

function renderMarkdown(source: string, page: string) {
  const escaped = source
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const withImages = escaped.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_match, alt, href) => {
    const resolved = resolveDocPath(page, href);
    const src = resolved.startsWith("http") ? resolved : `/api/docs/${resolved}`;
    return `<img alt="${alt}" src="${src}" />`;
  });
  return withImages
    .replace(/```[\s\S]*?```/g, (block) => `<pre>${block.replace(/```\w*\n?/, "").replace(/```$/, "")}</pre>`)
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/^## (.*)$/gm, "<h2>$1</h2>")
    .replace(/^# (.*)$/gm, "<h1>$1</h1>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label, href) => {
      const resolved = resolveDocPath(page, href);
      const target = resolved.endsWith(".md") ? `#/design/${resolved}` : href.startsWith("http") ? href : resolved;
      return `<a href="${target}">${label}</a>`;
    })
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/^\s*[-*] (.*)$/gm, "<li>$1</li>")
    .replace(/(<li>.*<\/li>\n?)+/g, (list) => `<ul>${list}</ul>`)
    .replace(/^\|(.+)\|$/gm, (row) => {
      if (/^\|?\s*-+/.test(row.replace(/\|/g, ""))) return "";
      const cells = row.split("|").slice(1, -1).map((cell) => `<td>${cell.trim()}</td>`).join("");
      return `<tr>${cells}</tr>`;
    })
    .replace(/(<tr>.*<\/tr>\n?)+/g, (table) => `<table>${table}</table>`)
    .replace(/\n\n/g, "</p><p>")
    .replace(/^/, "<p>")
    .concat("</p>");
}
