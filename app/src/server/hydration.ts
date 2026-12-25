/** Reconcile a Hub authoring checkout. Run with npm run hydrate -- --watch. */
import { createHash } from "node:crypto";
import { watch } from "node:fs";
import { mkdir, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import YAML from "yaml";
import { loadSettings, usesS3 } from "./config.js";
import { parseKey } from "./identity.js";
import { openLake } from "./lake.js";
import { ontologyReference, readProductObjects } from "./ontology.js";

type Descriptor = {
  id: string; version: string; kind: string; scope?: string; productScope?: string;
  name: string; text?: string; description?: string; stage?: string;
  skills?: string[]; tools?: string[]; enhances?: string[]; references?: string[];
};
type Mapping = { ref: string; kind: string; product: string; localId: string; adoptHash?: string };
type Target = { source: string; kind: string; scope: string; key: string; desired: string };
type Source = { key: string; item: Descriptor; hash: string };
type Manifest = { generation: number; inputDigest?: string; status: string; sources?: {key: string; contentHash: string}[] };
const classes: Record<string, [string, string]> = {
  skill: ["Skill", "instruction"], agent: ["Agent", "job"], workflow: ["RegistryWorkflow", "steps"],
  script: ["Script", "contract"], tool: ["Tool", "contract"],
};
const hash = (s: string | Buffer) => "sha256:" + createHash("sha256").update(s).digest("hex");
const ref = (item: Descriptor) => item.id + "@" + item.version;
const scope = (item: Descriptor) => item.scope || item.productScope || "";

async function files(root: string): Promise<string[]> {
  const entries = await readdir(root, {withFileTypes: true, recursive: true});
  return entries.filter(e => e.isFile()).map(e => path.relative(root, path.join(e.parentPath, e.name))).sort();
}

async function catalog(root: string) {
  const sources = new Map<string, Source>();
  const manifest = [];
  for (const key of await files(path.join(root, "registry"))) {
    if (!/\.(json|py)$/.test(key)) continue;
    const bytes = await readFile(path.join(root, "registry", key));
    const digest = hash(bytes);
    manifest.push(key + "\0" + digest + "\n");
    if (!key.endsWith(".json")) continue;
    const item: Descriptor = JSON.parse(bytes.toString());
    if (!item.id || !item.kind || !item.version) continue;
    if (sources.has(ref(item))) throw new Error("Duplicate executable reference " + ref(item));
    sources.set(ref(item), {key: "registry/" + key, hash: digest, item});
  }
  return {sources, digest: hash(manifest.join(""))};
}

function openLedger(file: string) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS sync_state (
      source TEXT, target_kind TEXT, scope TEXT, target_key TEXT, desired_digest TEXT,
      state TEXT, applied_digest TEXT, output_version TEXT, last_error TEXT,
      PRIMARY KEY(source,target_kind,scope,target_key)
    )`);
  return db;
}

function record(db: DatabaseSync, t: Target, state: string, version = "", error = "") {
  db.prepare(`INSERT INTO sync_state VALUES (?,?,?,?,?,?,?,?,?)
    ON CONFLICT(source,target_kind,scope,target_key) DO UPDATE SET desired_digest=excluded.desired_digest,
    state=excluded.state, last_error=excluded.last_error,
    applied_digest=COALESCE(excluded.applied_digest,sync_state.applied_digest),
    output_version=COALESCE(excluded.output_version,sync_state.output_version)`)
    .run(t.source,t.kind,t.scope,t.key,t.desired,state,state === "applied" ? t.desired : null,version || null,error);
}

const start = "<!-- hub-registry ";
const end = "<!-- /hub-registry -->";

function render(source: Source, mapping: Mapping, original: string | undefined, links: Map<string,string[]>) {
  const item = source.item;
  const [type, heading] = classes[item.kind];
  const sections = [`## ${mapping.adoptHash ? "executable" : heading}`, "", item.text || item.description || "", "",
    "Executable: `" + ref(item) + "`"];
  for (const [predicate, targets] of links) sections.push("", "## " + predicate, "", ...targets.map(id => "- " + id));
  const content = sections.join("\n") + "\n";
  if (content.includes(start) || content.includes(end)) throw new Error("Reserved marker in descriptor");
  const block = start + hash(content) + " -->\n" + content + end;
  if (!original) {
    const envelope = {id: mapping.localId, type, name: item.name, status: "draft", schemaVersion: "1.0",
      harnessId: item.id, ...(item.stage ? {stage:item.stage} : {}), ...Object.fromEntries(links)};
    return "---\n" + YAML.stringify(envelope) + "---\n\n# " + item.name + "\n\n" + block + "\n";
  }
  const match = original.match(/<!-- hub-registry (sha256:[0-9a-f]{64}) -->\n([\s\S]*?)<!-- \/hub-registry -->/);
  if (!match) {
    if (hash(original) !== mapping.adoptHash) throw new Error("Existing authored page needs adoption or conflict review");
    return original.trimEnd() + "\n\n" + block + "\n";
  }
  if (hash(match[2]) !== match[1]) throw new Error("Generated section was edited");
  const envelope = /^---\n([\s\S]*?)\n---\n/.exec(original);
  if (!envelope) throw new Error("Missing document envelope");
  const meta = YAML.parse(envelope[1]);
  if (meta.harnessId !== item.id || meta.id !== mapping.localId || meta.type !== type) throw new Error("Document identity changed");
  let updated = original.replace(match[0], () => block);
  if (!mapping.adoptHash) {
    // Keep human links when replacing the previously generated contributions.
    for (const predicate of ["references","enhances","employs","permits"]) {
      const old = match[2].split("## " + predicate + "\n\n")[1]?.split("\n\n")[0].trim().split("\n").map(l => l.slice(2)) || [];
      const retained = (meta[predicate] || []).filter((id: string) => !old.includes(id));
      const merged = [...new Set([...retained, ...(links.get(predicate) || [])])];
      if (merged.length) meta[predicate] = merged;
      else delete meta[predicate];
    }
    meta.name = item.name;
    if (item.stage) meta.stage = item.stage; else delete meta.stage;
    updated = updated.replace(envelope[0], () => "---\n" + YAML.stringify(meta) + "---\n");
  }
  return updated;
}

export async function hydrate(mode: "preview" | "apply" | "status") {
  const settings = loadSettings();
  if (usesS3(settings)) throw new Error("Run authoring sync against a Hub checkout using LAKE_ROOT");
  const root = settings.lakeRoot;
  const stateDir = path.join(root, ".hydration");
  const preview = mode === "preview";
  if (!preview) await mkdir(stateDir, {recursive:true});
  const db = openLedger(preview ? ":memory:" : path.join(stateDir, "sync.sqlite"));
  try {
    if (mode === "status") return db.prepare("SELECT * FROM sync_state ORDER BY scope,source,target_kind").all();
    const lake = openLake(settings, !preview);
    const {sources, digest} = await catalog(root);
    const mappings: Mapping[] = JSON.parse(await readFile(path.join(root, "registry-pages.json"), "utf8"));
    const keys = await lake.listKeys("documentation/products/");
    const products = keys.filter(k => /^documentation\/products\/[^/]+\/product.md$/.test(k)).map(k => k.split("/")[2]);
    const mapped = new Map<string, string>();
    const destinations = new Set<string>();
    for (const m of mappings) {
      if (!Object.hasOwn(classes, m.kind) || !products.includes(m.product) || !/^[A-Z][A-Z0-9]*-[a-zA-Z0-9-]+$/.test(m.localId))
        throw new Error("Invalid registry page mapping " + JSON.stringify(m));
      const key = `documentation/products/${m.product}/registry/${m.kind}s/${m.localId}.md`;
      if (mapped.has(m.ref) || destinations.has(m.product + "/" + m.localId)) throw new Error("Duplicate registry page mapping " + key);
      mapped.set(m.ref,key); destinations.add(m.product + "/" + m.localId);
    }
    const existing = new Map<string,string[]>();
    for (const key of [...keys, ...await lake.listKeys("documentation/foundation/")]) {
      if (!key.includes("/registry/") || !parseKey(key)) continue;
      const raw = await readFile(path.join(root,key), "utf8");
      const meta = YAML.parse(raw.match(/^---\n([\s\S]*?)\n---/)?.[1] || "{}");
      if (!meta.harnessId) continue;
      const index = [parseKey(key)!.scope,meta.type,meta.harnessId].join("/");
      existing.set(index,[...(existing.get(index) || []),meta.id]);
    }
    let loaded: string | undefined;
    if (process.env.HARNESS_WORKER_URL) {
      try {
        const response = await fetch(process.env.HARNESS_WORKER_URL.replace(/\/$/,"") + "/catalog-receipt", {signal:AbortSignal.timeout(3000)});
        if (response.ok) loaded = (await response.json() as {packageDigest:string}).packageDigest;
      } catch { /* Preserve last successful receipt while the worker is unavailable. */ }
    }
    db.exec("BEGIN IMMEDIATE");
    db.exec("UPDATE sync_state SET state='retired' WHERE state<>'retired'");
    for (const source of sources.values()) {
      const item = source.item;
      const t = {source:source.key,kind:"harness",scope:scope(item),key:ref(item),desired:digest};
      record(db,t,loaded === digest ? "applied" : "pending",loaded === digest ? digest : "");
      if (!mapped.has(ref(item))) {
        const hasPage = [...existing.keys()].some(k => k.endsWith("/" + (classes[item.kind]?.[0] || item.kind) + "/" + item.id)
          && (!scope(item) || k.startsWith(scope(item) + "/")));
        record(db,{...t,kind:"hub",desired:source.hash},hasPage ? "author-owned" : "mapping-needed");
      }
    }
    for (const m of mappings) {
      const source = sources.get(m.ref);
      const key = mapped.get(m.ref)!;
      const t = {source:source?.key || m.ref,kind:"hub",scope:m.product,key,desired:source?.hash || ""};
      try {
        if (!source || source.item.kind !== m.kind || scope(source.item) !== m.product) throw new Error("Missing or mismatched descriptor " + m.ref);
        const product = await readFile(path.join(root,"documentation/products",m.product,"product.md"),"utf8");
        const pins = YAML.parse(product.match(/^---\n([\s\S]*?)\n---/)![1]);
        const links = new Map<string,string[]>();
        for (const [field,predicate] of [["references","references"],["enhances","enhances"],["skills","employs"],["tools","permits"]] as const) {
          for (const raw of source.item[field] || []) {
            const candidates = raw.includes("@") ? [sources.get(raw)?.item].filter(Boolean) as Descriptor[] :
              [...sources.values()].map(s => s.item).filter(d => d.id === raw && (field !== "enhances" || d.kind === "agent"));
            const ids = new Set<string>();
            for (const d of candidates) {
              const own = mapped.get(ref(d));
              if (own && scope(d) === m.product) ids.add(parseKey(own)!.localId);
              for (const band of [m.product,pins.factoryRelease,pins.platformRevision]) {
                for (const id of existing.get([band,classes[d.kind]?.[0],d.id].join("/")) || [])
                  ids.add(band === m.product ? id : "foundation:" + id);
              }
            }
            if (ids.size !== 1) throw new Error("Unresolved or ambiguous " + field + " reference " + raw);
            links.set(predicate,[...new Set([...(links.get(predicate) || []),...ids])]);
          }
        }
        const previous = await readLocal(root,key);
        const next = render(source,m,previous,links);
        const changed = previous !== next;
        if (changed && !preview) await lake.put(key,next,previous === undefined ? null : hash(previous).slice(7));
        record(db,t,preview && changed ? "would-write" : "applied",hash(next));
        await graphReceipt(root,db,{...t,kind:"graph",desired:hash(next)},key);
      } catch (err) { record(db,t,"conflict","",String(err)); }
    }
    for (const product of products) {
      const {objects} = await readProductObjects(lake,product);
      for (const [kind,entries] of Object.entries(objects)) for (const [name,body] of Object.entries(entries)) {
        const prefix = `documentation/products/${product}/ontology`;
        const key = `${prefix}/reference/${kind}/${name}.md`;
        const raw = ontologyReference(body);
        const desired = hash(raw);
        const t = {source:`${prefix}/versions/${kind}/${name}/${body.ontologyVersion}.yaml`,kind:"hub",scope:product,key,desired};
        const old = await readLocal(root,key);
        if (old !== raw && !preview) await lake.put(key,raw,old === undefined ? null : hash(old).slice(7));
        record(db,t,preview && old !== raw ? "would-write" : "applied",desired);
        const projection = await readLocal(root,`documentation/projections/product/${product}/current.json`);
        const pointer = projection && JSON.parse(projection);
        const applied = pointer?.ontology?.productObjects?.[kind]?.[name] === body.ontologyVersion;
        record(db,{...t,kind:"graph",key:name},applied ? "applied" : "pending",applied ? String(pointer.generation) : "");
      }
    }
    const manifests = new Map<string, {pointer: Manifest | null; manifest: Manifest | null; held: Manifest | null}>();
    for (const key of keys) {
      const address = parseKey(key);
      if (!address) continue;
      let evidence = manifests.get(address.scope);
      if (!evidence) {
        evidence = await projectionEvidence(root,address.scope);
        manifests.set(address.scope,evidence);
      }
      const raw = await readLocal(root,key);
      if (raw === undefined) continue;
      recordGraph(db,{source:key,kind:"graph",scope:address.scope,key:address.localId,desired:hash(raw)},key,evidence);
    }
    db.exec("COMMIT");
    return db.prepare("SELECT * FROM sync_state ORDER BY scope,source,target_kind").all();
  } finally { db.close(); }
}

async function readLocal(root: string,key: string) {
  try { return await readFile(path.join(root,key),"utf8"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined; throw error; }
}

async function graphReceipt(root: string,db: DatabaseSync,t: Target,key: string) {
  recordGraph(db,t,key,await projectionEvidence(root,t.scope));
}

async function projectionEvidence(root: string,scope: string) {
  const prefix = `documentation/projections/product/${scope}/`;
  const pointer: Manifest | null = JSON.parse(await readLocal(root,prefix+"current.json") || "null");
  const manifest: Manifest | null = pointer && JSON.parse(await readLocal(root,prefix+pointer.generation+"/manifest.json") || "null");
  const held: Manifest | null = JSON.parse(await readLocal(root,prefix+"held.json") || "null");
  return {pointer,manifest,held};
}

function recordGraph(db: DatabaseSync,t: Target,key: string,{pointer,manifest,held}: Awaited<ReturnType<typeof projectionEvidence>>) {
  const matches = (m: Manifest | null) => m?.sources?.some(s => s.key === key && s.contentHash === t.desired);
  if (pointer?.status !== "retired" && matches(manifest)) record(db,t,"applied",String(pointer!.generation));
  else record(db,t,matches(held) ? "held" : "pending");
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const flags = new Set(process.argv.slice(2));
  const mode = flags.has("--preview") ? "preview" : flags.has("--status") ? "status" : "apply";
  if (!flags.has("--watch")) {
    const rows = await hydrate(mode);
    console.log(JSON.stringify(rows,null,2));
    if (rows.some(r => r.state === "conflict")) process.exitCode = 1;
  } else {
    let running = false, dirty = true;
    async function flush() {
      if (running || !dirty) return;
      running = true; dirty = false;
      try {
        const rows = await hydrate("apply");
        for (const r of rows.filter(r => r.state === "conflict")) console.error(r.source,r.last_error);
      } catch (e) { console.error(e); dirty = true; }
      finally { running = false; }
    }
    watch(loadSettings().lakeRoot,{recursive:true},(_,name) => {
      if (name && !name.startsWith(".hydration") && !name.includes("/.hydration-")) dirty = true;
    });
    setInterval(flush,500);
    setInterval(() => { dirty = true; },30000);
    await flush();
  }
}
