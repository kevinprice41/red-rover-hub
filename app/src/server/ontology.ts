import YAML from "yaml";
import { FACTORY_PREDICATES, FOUNDATION_COLLECTIONS, PRODUCT_COLLECTIONS } from "../shared/model.js";
import type { Lake } from "./lake.js";

const NAME = /^[A-Za-z][A-Za-z0-9]*$/;
const OPEN_ENDS = new Set(["Any", "Child"]);
const FOUNDATION_CLASSES = new Set([...Object.values(FOUNDATION_COLLECTIONS), ...Object.values(PRODUCT_COLLECTIONS), "Product", "Agent", "Skill", "Tool", "Script", "RegistryWorkflow", "PublicApi", "Artifact", "Actor"]);
const FOUNDATION_FILES = ["manifest.yaml", "types.yaml", "relations.yaml", "vocabulary.ttl", "shapes.ttl", "policy.ttl"] as const;
const OBJECT_KINDS = ["concepts", "classes", "predicates", "shapes"] as const;
const KIND_BUCKET: Record<string, ObjectKind> = {
  concept: "concepts",
  concepts: "concepts",
  class: "classes",
  classes: "classes",
  predicate: "predicates",
  predicates: "predicates",
  shape: "shapes",
  shapes: "shapes",
};
const KIND_NAME: Record<ObjectKind, string> = {
  concepts: "concept",
  classes: "class",
  predicates: "predicate",
  shapes: "shape",
};

export function objectKindBucket(kind: string): ObjectKind | null {
  return KIND_BUCKET[kind] || null;
}

export type ObjectKind = (typeof OBJECT_KINDS)[number];

export type OntologyRef = {
  id: string;
  ontologyVersion?: number;
  layer?: string;
};

export type OntologyObject = Record<string, unknown> & {
  id: string;
  kind: string;
  layer?: string;
  ontologyVersion: number;
};

export type OntologyPins = Record<ObjectKind, Record<string, number>>;

export type OntologyExtension = {
  schemaVersion: string;
  concepts: Record<string, Record<string, unknown>>;
  classes: Record<string, Record<string, unknown>>;
  predicates: Record<string, Record<string, unknown>>;
  shapes: Record<string, Record<string, unknown>>;
};

export type ProductOntologyManifest = {
  productId: string;
  factoryRelease?: string;
  schemaVersion: string;
  objects: OntologyPins;
};

export function emptyExtension(): OntologyExtension {
  return { schemaVersion: "1.0", concepts: {}, classes: {}, predicates: {}, shapes: {} };
}

export function emptyPins(): OntologyPins {
  return { concepts: {}, classes: {}, predicates: {}, shapes: {} };
}

export function extensionKey(productId: string): string {
  return `documentation/products/${productId}/ontology/extension.yaml`;
}

export function ontologyManifestKey(productId: string): string {
  return `documentation/products/${productId}/ontology/manifest.yaml`;
}

export function productObjectKey(productId: string, kind: string, name: string): string {
  return `documentation/products/${productId}/ontology/objects/${kind}/${name}.yaml`;
}

export function productObjectVersionKey(productId: string, kind: string, name: string, version: number): string {
  return `documentation/products/${productId}/ontology/versions/${kind}/${name}/${version}.yaml`;
}

export function isProductOntologyKey(key: string, productId?: string): boolean {
  const clean = key.replace(/^\/+/, "");
  const match = /^documentation\/products\/([^/]+)\/ontology\/(?:extension\.yaml|manifest\.yaml|objects\/|versions\/)/.exec(clean);
  if (!match) return false;
  if (productId && match[1] !== productId) return false;
  return true;
}

export function isFoundationOntologyKey(key: string): boolean {
  const clean = key.replace(/^\/+/, "");
  return /^documentation\/foundation\/[^/]+\/ontology\//.test(clean);
}

function asMap(value: unknown, label: string): Record<string, Record<string, unknown>> {
  if (value == null) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Product ontology ${label} is not a mapping`);
  }
  return value as Record<string, Record<string, unknown>>;
}

export function parseRef(value: unknown): OntologyRef {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const data = value as Record<string, unknown>;
    const ref: OntologyRef = { id: String(data.id || data.name || "") };
    if (data.ontologyVersion != null && data.ontologyVersion !== "") ref.ontologyVersion = Number(data.ontologyVersion);
    if (data.layer) ref.layer = String(data.layer);
    return ref;
  }
  return { id: String(value || "") };
}

export function refId(value: unknown): string {
  return parseRef(value).id;
}

function asRefs(value: unknown): OntologyRef[] {
  if (value == null || value === "") return [];
  return Array.isArray(value) ? value.map(parseRef) : [parseRef(value)];
}

function asList(value: unknown): string[] {
  return asRefs(value).map((item) => item.id).filter(Boolean);
}

export function parseExtension(raw: string | null | undefined): OntologyExtension {
  if (!raw) return emptyExtension();
  const loaded = YAML.parse(raw) ?? {};
  if (!loaded || typeof loaded !== "object" || Array.isArray(loaded)) {
    throw new Error("Product ontology extension is not a mapping");
  }
  const data = loaded as Record<string, unknown>;
  return {
    schemaVersion: String(data.schemaVersion || "1.0"),
    concepts: asMap(data.concepts, "concepts"),
    classes: asMap(data.classes, "classes"),
    predicates: asMap(data.predicates, "predicates"),
    shapes: asMap(data.shapes, "shapes"),
  };
}

export function validateExtension(extension: OntologyExtension, extra?: OntologyExtension): void {
  const reserved = new Set<string>([
    ...FOUNDATION_CLASSES,
    ...FACTORY_PREDICATES,
    "violates",
    "observedListener",
    "observedDecision",
    "classifiedAs",
    ...Object.keys(extra?.concepts || {}),
    ...Object.keys(extra?.classes || {}),
    ...Object.keys(extra?.predicates || {}),
    ...Object.keys(extra?.shapes || {}),
  ]);
  for (const name of [...Object.keys(extension.concepts), ...Object.keys(extension.classes), ...Object.keys(extension.predicates), ...Object.keys(extension.shapes)]) {
    if (!NAME.test(name)) throw new Error(`Ontology name ${name} is not an identifier`);
    if (reserved.has(name)) throw new Error(`Product ontology cannot redefine foundation name ${name}`);
  }
  const knownClasses = new Set([...FOUNDATION_CLASSES, ...Object.keys(extra?.classes || {}), ...Object.keys(extension.classes)]);
  const knownEnds = new Set([...knownClasses, ...Object.keys(extra?.concepts || {}), ...Object.keys(extension.concepts), ...OPEN_ENDS]);
  for (const [name, spec] of Object.entries(extension.classes)) {
    const parent = refId(spec.subclassOf);
    if (!knownClasses.has(parent) || parent === name) {
      throw new Error(`Product class ${name} must subclass a known class`);
    }
  }
  for (const [name, spec] of Object.entries(extension.predicates)) {
    const domain = asList(spec.domain);
    const range = asList(spec.range);
    if (!domain.length || !range.length) throw new Error(`Product predicate ${name} needs domain and range`);
    const unknown = [...domain, ...range].filter((item) => !knownEnds.has(item));
    if (unknown.length) throw new Error(`Product predicate ${name} names unknown ends: ${unknown.join(", ")}`);
  }
}

export async function readFoundationOntology(lake: Lake, release = "2026.12") {
  const files: Record<string, string> = {};
  const versions: Record<string, string> = {};
  for (const name of FOUNDATION_FILES) {
    const object = await lake.get(`documentation/foundation/${release}/ontology/${name}`);
    files[name] = object?.body || "";
    if (object) versions[name] = object.versionId;
  }
  const manifest = files["manifest.yaml"] ? ((YAML.parse(files["manifest.yaml"]) || {}) as Record<string, unknown>) : {};
  const objects = await readFoundationObjects(lake, release);
  return {
    release,
    factoryRelease: String(manifest.factoryRelease || release),
    ontologyVersion: String(manifest.ontologyVersion || release),
    source: `documentation/foundation/${release}/ontology`,
    files,
    versions,
    objects: objects.objects,
    objectPins: objects.pins,
    types: files["types.yaml"],
    relations: files["relations.yaml"],
    classes: [...FOUNDATION_CLASSES].sort(),
    predicates: [...FACTORY_PREDICATES],
    immutable: ["foundation"],
  };
}

function frontmatter(raw: string): Record<string, unknown> {
  const match = raw.match(/^---\n([\s\S]*?)\n---/);
  return match ? ((YAML.parse(match[1]) || {}) as Record<string, unknown>) : {};
}

export async function productScopePins(lake: Lake, productId: string) {
  const object = await lake.get(`documentation/products/${productId}/product.md`);
  const envelope = object?.body ? frontmatter(object.body) : {};
  return {
    clientId: String(envelope.clientId || ""),
    industryId: String(envelope.industryId || ""),
  };
}

function mergeExtensions(base: OntologyExtension, extra: OntologyExtension): OntologyExtension {
  return {
    schemaVersion: extra.schemaVersion || base.schemaVersion,
    concepts: { ...base.concepts, ...extra.concepts },
    classes: { ...base.classes, ...extra.classes },
    predicates: { ...base.predicates, ...extra.predicates },
    shapes: { ...base.shapes, ...extra.shapes },
  };
}

export async function readScopeExtension(lake: Lake, kind: "clients" | "industries", scopeId: string) {
  const prefix = `documentation/${kind}/${scopeId}/ontology`;
  const manifestObject = await lake.get(`${prefix}/manifest.yaml`);
  const manifest = manifestObject?.body ? ((YAML.parse(manifestObject.body) || {}) as Record<string, unknown>) : {};
  const rawPins = (manifest.objects || {}) as Record<string, Record<string, number>>;
  const objects: Record<ObjectKind, Record<string, OntologyObject>> = { concepts: {}, classes: {}, predicates: {}, shapes: {} };
  const pins = emptyPins();
  if (Object.keys(rawPins).length) {
    for (const objectKind of OBJECT_KINDS) {
      for (const [name, version] of Object.entries(rawPins[objectKind] || {})) {
        const versioned = await lake.get(`${prefix}/versions/${objectKind}/${name}/${version}.yaml`);
        const current = versioned || (await lake.get(`${prefix}/objects/${objectKind}/${name}.yaml`));
        if (!current) throw new Error(`${kind} ontology object ${objectKind}/${name}@${version} is missing`);
        objects[objectKind][name] = (YAML.parse(current.body) || {}) as OntologyObject;
        pins[objectKind][name] = Number(version);
      }
    }
  }
  const extensionObject = await lake.get(`${prefix}/extension.yaml`);
  const extension = Object.keys(rawPins).length ? composeExtension(objects) : parseExtension(extensionObject?.body);
  return {
    extension,
    objects,
    pins,
    key: `${prefix}/manifest.yaml`,
    scopeId,
    kind,
  };
}

export async function loadScopeOntologies(lake: Lake, productId: string) {
  const pins = await productScopePins(lake, productId);
  const layers: Record<string, Awaited<ReturnType<typeof readScopeExtension>>> = {};
  let composed = emptyExtension();
  if (pins.industryId) {
    layers.industry = await readScopeExtension(lake, "industries", pins.industryId);
    composed = mergeExtensions(composed, layers.industry.extension);
  }
  if (pins.clientId) {
    layers.client = await readScopeExtension(lake, "clients", pins.clientId);
    composed = mergeExtensions(composed, layers.client.extension);
  }
  return { pins, layers, composed };
}

export async function readFoundationObjects(lake: Lake, release: string) {
  const objects: Record<ObjectKind, Record<string, OntologyObject>> = { concepts: {}, classes: {}, predicates: {}, shapes: {} };
  const pins = emptyPins();
  const keys = await lake.listKeys(`documentation/foundation/${release}/ontology/objects/`);
  for (const key of keys) {
    const parts = key.split("/");
    const kind = parts.at(-2) as ObjectKind;
    const name = (parts.at(-1) || "").replace(/\.yaml$/, "");
    if (!OBJECT_KINDS.includes(kind) || !name) continue;
    const object = await lake.get(key);
    if (!object) continue;
    const body = (YAML.parse(object.body) || {}) as OntologyObject;
    objects[kind][name] = body;
    pins[kind][name] = Number(body.ontologyVersion || 1);
  }
  return { objects, pins };
}

export async function readProductManifest(lake: Lake, productId: string): Promise<ProductOntologyManifest> {
  const object = await lake.get(ontologyManifestKey(productId));
  const loaded = object?.body ? ((YAML.parse(object.body) || {}) as Record<string, unknown>) : {};
  const objects = emptyPins();
  const raw = (loaded.objects || {}) as Record<string, Record<string, number>>;
  for (const kind of OBJECT_KINDS) {
    objects[kind] = { ...(raw[kind] || {}) };
  }
  return {
    productId,
    factoryRelease: loaded.factoryRelease ? String(loaded.factoryRelease) : undefined,
    schemaVersion: String(loaded.schemaVersion || "1.0"),
    objects,
  };
}

async function readProductObject(lake: Lake, productId: string, kind: string, name: string, version: number): Promise<OntologyObject | null> {
  const versioned = await lake.get(productObjectVersionKey(productId, kind, name, version));
  const object = versioned || (await lake.get(productObjectKey(productId, kind, name)));
  if (!object) return null;
  const body = (YAML.parse(object.body) || {}) as OntologyObject;
  if (!versioned && Number(body.ontologyVersion || 1) !== version) return null;
  return body;
}

export async function readProductObjects(lake: Lake, productId: string) {
  const manifest = await readProductManifest(lake, productId);
  const objects: Record<ObjectKind, Record<string, OntologyObject>> = { concepts: {}, classes: {}, predicates: {}, shapes: {} };
  for (const kind of OBJECT_KINDS) {
    for (const [name, version] of Object.entries(manifest.objects[kind] || {})) {
      const body = await readProductObject(lake, productId, kind, name, Number(version));
      if (!body) throw new Error(`Product ontology object ${kind}/${name}@${version} is missing`);
      objects[kind][name] = body;
    }
  }
  return { manifest, objects };
}

export function composeExtension(objects: Record<ObjectKind, Record<string, OntologyObject>>): OntologyExtension {
  const extension = emptyExtension();
  for (const [name, spec] of Object.entries(objects.concepts || {})) {
    const { id: _id, kind: _kind, layer: _layer, ...rest } = spec;
    extension.concepts[name] = { ...rest, ontologyVersion: Number(spec.ontologyVersion || 1) };
  }
  for (const [name, spec] of Object.entries(objects.classes || {})) {
    const parent = parseRef(spec.subclassOf);
    const { id: _id, kind: _kind, layer: _layer, subclassOf: _parent, ...rest } = spec;
    extension.classes[name] = {
      ...rest,
      subclassOf: parent.id,
      subclassOfVersion: parent.ontologyVersion,
      ontologyVersion: Number(spec.ontologyVersion || 1),
      cites: { subclassOf: parent },
    };
  }
  for (const [name, spec] of Object.entries(objects.predicates || {})) {
    const domain = asRefs(spec.domain);
    const range = asRefs(spec.range);
    const { id: _id, kind: _kind, layer: _layer, domain: _domain, range: _range, ...rest } = spec;
    extension.predicates[name] = {
      ...rest,
      domain: domain.map((item) => item.id),
      range: range.map((item) => item.id),
      ontologyVersion: Number(spec.ontologyVersion || 1),
      cites: { domain, range },
    };
  }
  for (const [name, spec] of Object.entries(objects.shapes || {})) {
    const target = parseRef(spec.targetClass);
    const { id: _id, kind: _kind, layer: _layer, targetClass: _target, ...rest } = spec;
    extension.shapes[name] = {
      ...rest,
      targetClass: target.id,
      ontologyVersion: Number(spec.ontologyVersion || 1),
      cites: { targetClass: target },
    };
  }
  return extension;
}

export async function readProductExtension(lake: Lake, productId: string): Promise<OntologyExtension> {
  const { manifest, objects } = await readProductObjects(lake, productId);
  const hasObjects = OBJECT_KINDS.some((kind) => Object.keys(manifest.objects[kind] || {}).length);
  const extension = hasObjects ? composeExtension(objects) : parseExtension((await lake.get(extensionKey(productId)))?.body);
  validateExtension(extension, (await loadScopeOntologies(lake, productId)).composed);
  return extension;
}

export function extensionPredicates(extension: OntologyExtension): string[] {
  return Object.keys(extension.predicates);
}

export async function composedParseExtras(lake: Lake, productId: string) {
  const scopes = await loadScopeOntologies(lake, productId);
  let product = emptyExtension();
  try {
    product = await readProductExtension(lake, productId);
  } catch {
    product = emptyExtension();
  }
  return {
    predicates: [...new Set([...Object.keys(scopes.composed.predicates), ...Object.keys(product.predicates)])],
    classes: { ...scopes.composed.classes, ...product.classes },
  };
}

function currentVersion(
  id: string,
  pins: OntologyPins,
  foundationPins: OntologyPins,
): OntologyRef {
  if (OPEN_ENDS.has(id)) return { id };
  if (pins.concepts[id]) return { id, ontologyVersion: pins.concepts[id], layer: "product" };
  if (pins.classes[id]) return { id, ontologyVersion: pins.classes[id], layer: "product" };
  if (foundationPins.classes[id]) return { id, ontologyVersion: foundationPins.classes[id], layer: "foundation" };
  if (foundationPins.concepts[id]) return { id, ontologyVersion: foundationPins.concepts[id], layer: "foundation" };
  return { id, ontologyVersion: 1, layer: FOUNDATION_CLASSES.has(id) ? "foundation" : "product" };
}

function pinRef(value: unknown, pins: OntologyPins, foundationPins: OntologyPins): OntologyRef {
  const ref = parseRef(value);
  if (!ref.id) return ref;
  if (ref.ontologyVersion) return ref;
  return { ...currentVersion(ref.id, pins, foundationPins), ...ref, ontologyVersion: ref.ontologyVersion || currentVersion(ref.id, pins, foundationPins).ontologyVersion };
}

function objectBodyEqual(left: Record<string, unknown>, right: Record<string, unknown>): boolean {
  const strip = (value: Record<string, unknown>) => {
    const next = { ...value };
    delete next.ontologyVersion;
    return YAML.stringify(next);
  };
  return strip(left) === strip(right);
}

function extensionToObjects(
  extension: OntologyExtension,
  pins: OntologyPins,
  foundationPins: OntologyPins,
): Record<ObjectKind, Record<string, OntologyObject>> {
  const objects: Record<ObjectKind, Record<string, OntologyObject>> = { concepts: {}, classes: {}, predicates: {}, shapes: {} };
  for (const [name, spec] of Object.entries(extension.concepts)) {
    objects.concepts[name] = { id: name, kind: "concept", layer: "product", ontologyVersion: pins.concepts[name] || 1, ...spec };
  }
  for (const [name, spec] of Object.entries(extension.classes)) {
    objects.classes[name] = {
      id: name,
      kind: "class",
      layer: "product",
      ontologyVersion: pins.classes[name] || 1,
      ...spec,
      subclassOf: pinRef(spec.subclassOf, pins, foundationPins),
    };
  }
  for (const [name, spec] of Object.entries(extension.predicates)) {
    objects.predicates[name] = {
      id: name,
      kind: "predicate",
      layer: "product",
      ontologyVersion: pins.predicates[name] || 1,
      ...spec,
      domain: asRefs(spec.domain).map((item) => pinRef(item, pins, foundationPins)),
      range: asRefs(spec.range).map((item) => pinRef(item, pins, foundationPins)),
    };
  }
  for (const [name, spec] of Object.entries(extension.shapes)) {
    objects.shapes[name] = {
      id: name,
      kind: "shape",
      layer: "product",
      ontologyVersion: pins.shapes[name] || 1,
      ...spec,
      targetClass: spec.targetClass ? pinRef(spec.targetClass, pins, foundationPins) : spec.targetClass,
    };
  }
  return objects;
}

export function ontologyReference(body: OntologyObject): string {
  const heading = "# " + body.id;
  const lines = [heading, "", String(body.definition || body.description || ""), "",
    "Layer: " + body.layer, "Kind: " + body.kind, "Version: " + body.ontologyVersion];
  for (const field of ["subclassOf", "domain", "range", "targetClass"]) {
    if (!body[field]) continue;
    lines.push("", "## " + field, "");
    for (const ref of asRefs(body[field])) {
      lines.push("- " + ref.id + (ref.ontologyVersion ? "@" + ref.ontologyVersion : "") + (ref.layer ? " (" + ref.layer + ")" : ""));
    }
  }
  return lines.join("\n") + "\n";
}

async function putChanged(lake: Lake, key: string, body: string) {
  const previous = await lake.get(key);
  if (previous?.body !== body) await lake.put(key, body, previous?.etag ?? null);
}

const productWrites = new Map<string, Promise<unknown>>();

export async function writeProductObjects(
  lake: Lake,
  productId: string,
  incoming: Partial<Record<ObjectKind, Record<string, Record<string, unknown>>>>,
  factoryRelease?: string,
  replace = false,
) {
  const prior = productWrites.get(productId) ?? Promise.resolve();
  const job = prior.catch(() => {}).then(() => commitProductObjects(lake, productId, incoming, factoryRelease, replace));
  productWrites.set(productId, job);
  try { return await job; } finally {
    if (productWrites.get(productId) === job) productWrites.delete(productId);
  }
}

async function commitProductObjects(
  lake: Lake, productId: string, incoming: Partial<Record<ObjectKind, Record<string, Record<string, unknown>>>>,
  factoryRelease: string | undefined, replace: boolean,
) {
  const head = await lake.get(ontologyManifestKey(productId));
  const manifest = await readProductManifest(lake, productId);
  const foundation = await readFoundationObjects(lake, factoryRelease || manifest.factoryRelease || "2026.12");
  const current = await readProductObjects(lake, productId);
  const nextPins = emptyPins();
  if (!replace) {
    for (const kind of OBJECT_KINDS) nextPins[kind] = { ...manifest.objects[kind] };
  }
  const written: Array<{ kind: ObjectKind; id: string; ontologyVersion: number }> = [];

  const proposed: Record<ObjectKind, Record<string, Record<string, unknown>>> = {
    concepts: { ...(incoming.concepts || {}) },
    classes: { ...(incoming.classes || {}) },
    predicates: { ...(incoming.predicates || {}) },
    shapes: { ...(incoming.shapes || {}) },
  };

  const previewPins = emptyPins();
  for (const kind of OBJECT_KINDS) previewPins[kind] = { ...nextPins[kind] };
  const pending: Array<{ kind: ObjectKind; name: string; spec: Record<string, unknown>; previous?: OntologyObject }> = [];
  for (const kind of OBJECT_KINDS) {
    for (const [name, spec] of Object.entries(proposed[kind])) {
      if (!NAME.test(name)) throw new Error(`Ontology name ${name} is not an identifier`);
      pending.push({ kind, name, spec, previous: current.objects[kind][name] });
    }
  }

  const pinBody = (
    kind: ObjectKind,
    name: string,
    spec: Record<string, unknown>,
    version: number,
    pins: OntologyPins,
  ): OntologyObject => {
    const body: OntologyObject = {
      id: name,
      kind: KIND_NAME[kind],
      layer: "product",
      ...spec,
      ontologyVersion: version,
    };
    if (kind === "classes") body.subclassOf = pinRef(spec.subclassOf, pins, foundation.pins);
    if (kind === "predicates") {
      body.domain = asRefs(spec.domain).map((value) => pinRef(value, pins, foundation.pins));
      body.range = asRefs(spec.range).map((value) => pinRef(value, pins, foundation.pins));
    }
    if (kind === "shapes" && spec.targetClass) body.targetClass = pinRef(spec.targetClass, pins, foundation.pins);
    return body;
  };

  for (const item of pending) {
    previewPins[item.kind][item.name] = item.previous ? Number(item.previous.ontologyVersion || 1) : 1;
  }
  for (let pass = 0; pass < 2; pass += 1) {
    for (const item of pending) {
      const currentVersion = item.previous ? Number(item.previous.ontologyVersion || 1) : 1;
      const draft = pinBody(item.kind, item.name, item.spec, currentVersion, previewPins);
      previewPins[item.kind][item.name] =
        item.previous && objectBodyEqual(item.previous, draft) ? currentVersion : item.previous ? currentVersion + 1 : 1;
    }
  }

  const candidate = replace ? { concepts: {}, classes: {}, predicates: {}, shapes: {} } as typeof current.objects : current.objects;
  for (const item of pending) {
    const version = previewPins[item.kind][item.name];
    const body = pinBody(item.kind, item.name, item.spec, version, previewPins);
    candidate[item.kind][item.name] = body;
    nextPins[item.kind][item.name] = version;
    if (!item.previous || !objectBodyEqual(item.previous, body)) {
      written.push({ kind: item.kind, id: item.name, ontologyVersion: version });
    }
  }
  const composed = composeExtension(candidate);
  const scopes = await loadScopeOntologies(lake, productId);
  validateExtension(composed, scopes.composed);
  for (const { kind, id, ontologyVersion } of written) {
    const key = productObjectVersionKey(productId, kind, id, ontologyVersion);
    const raw = YAML.stringify(candidate[kind][id]);
    const previous = await lake.get(key);
    if (!previous) await lake.put(key, raw, null);
    else if (!objectBodyEqual(YAML.parse(previous.body), candidate[kind][id])) throw new Error("Conflicting ontology snapshot " + key);
  }
  const rawManifest = YAML.stringify({
    productId, factoryRelease: factoryRelease || manifest.factoryRelease || "2026.12", schemaVersion: "1.0", objects: nextPins,
  });
  if (head?.body !== rawManifest) await lake.put(ontologyManifestKey(productId), rawManifest, head?.etag ?? null);
  for (const { kind, name } of pending) {
    const body = candidate[kind][name];
    await putChanged(lake, productObjectKey(productId, kind, name), YAML.stringify(body));
    await putChanged(lake, `documentation/products/${productId}/ontology/reference/${kind}/${name}.md`, ontologyReference(body));
  }
  await putChanged(lake, extensionKey(productId), YAML.stringify(composed));
  return {
    productId,
    key: ontologyManifestKey(productId),
    objects: nextPins,
    written,
  };
}

export async function writeProductExtension(
  lake: Lake,
  productId: string,
  raw: string,
  factoryRelease?: string,
) {
  const extension = parseExtension(raw);
  const scopes = await loadScopeOntologies(lake, productId);
  validateExtension(extension, scopes.composed);
  const manifest = await readProductManifest(lake, productId);
  const foundation = await readFoundationObjects(lake, factoryRelease || manifest.factoryRelease || "2026.12");
  return writeProductObjects(lake, productId, extensionToObjects(extension, manifest.objects, foundation.pins), factoryRelease, true);
}

export async function productOntologyPayload(lake: Lake, productId: string, release = "2026.12") {
  const foundation = await readFoundationOntology(lake, release);
  const { manifest, objects } = await readProductObjects(lake, productId);
  const productExtension = await readProductExtension(lake, productId);
  const scopes = await loadScopeOntologies(lake, productId);
  const extension = mergeExtensions(scopes.composed, productExtension);
  return {
    productId,
    factoryRelease: release,
    clientId: scopes.pins.clientId,
    industryId: scopes.pins.industryId,
    objects: manifest.objects,
    objectBodies: objects,
    references: Object.fromEntries(OBJECT_KINDS.map(kind => [kind, Object.fromEntries(
      Object.entries(objects[kind]).map(([id, body]) => [id, ontologyReference(body)])
    )])),
    foundation,
    extension,
    productExtension,
    scopeOntologies: {
      industry: scopes.layers.industry
        ? { ...scopes.layers.industry.pins, concepts: scopes.layers.industry.extension.concepts, key: scopes.layers.industry.key, scopeId: scopes.layers.industry.scopeId }
        : undefined,
      client: scopes.layers.client
        ? { ...scopes.layers.client.pins, concepts: scopes.layers.client.extension.concepts, classes: scopes.layers.client.extension.classes, key: scopes.layers.client.key, scopeId: scopes.layers.client.scopeId }
        : undefined,
    },
    predicates: [...foundation.predicates, ...extensionPredicates(extension)],
    writable: ["concepts", "classes", "predicates", "shapes"],
    immutable: foundation.immutable,
    key: ontologyManifestKey(productId),
  };
}
