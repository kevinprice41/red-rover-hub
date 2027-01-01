import { createHash } from "node:crypto";
import YAML from "yaml";
import {
  FACTORY_PREDICATES,
  type Edge,
  type Finding,
  type ParsedDocument,
} from "../shared/model.js";
import { hubId, parseKey } from "./identity.js";
import { resolveLabels } from "./labels.js";

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/;
const HEADING = /^(#{1,6})\s+(.+?)\s*$/;
const WIKILINK = /\[\[([^\]]+)\]\]/g;
const MDLINK = /\[([^\]]*)\]\(([^)]+)\)/g;
const TABLE_ROW = /^\|(.+)\|$/;
function predicateSet(extra: Iterable<string> = []): Set<string> {
  return new Set<string>([...FACTORY_PREDICATES, ...extra]);
}

export function contentHash(raw: string): string {
  return `sha256:${createHash("sha256").update(raw, "utf8").digest("hex")}`;
}

export function typeMatchesCollection(
  declared: string,
  className: string,
  classes: Record<string, { subclassOf?: unknown }> = {},
): boolean {
  if (!declared || declared === className) return true;
  let current = declared;
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    seen.add(current);
    const parent = classes[current]?.subclassOf;
    const parentId = parent && typeof parent === "object" ? String((parent as { id?: string }).id || "") : String(parent || "");
    if (parentId === className) return true;
    current = parentId;
  }
  return false;
}

export function parseDocument(
  key: string,
  raw: string,
  versionId = "local",
  extraPredicates: Iterable<string> = [],
  extraClasses: Record<string, { subclassOf?: unknown }> = {},
): ParsedDocument | null {
  const address = parseKey(key);
  if (!address) return null;
  const findings: Finding[] = [];
  const match = FRONTMATTER.exec(raw);
  let envelope: Record<string, unknown> = {};
  let body = raw;
  if (!match) {
    findings.push({
      code: "schema.envelope",
      subject: hubId(address.corpus, address.scope, address.localId),
      statement: "Document is missing YAML frontmatter.",
    });
  } else {
    const loaded = YAML.parse(match[1]) ?? {};
    envelope = loaded && typeof loaded === "object" && !Array.isArray(loaded) ? loaded : {};
    body = match[2];
  }

  const id = hubId(address.corpus, address.scope, address.localId);
  const declaredId = String(envelope.id ?? address.localId);
  if (address.collection !== "product" && declaredId !== address.localId) {
    findings.push({
      code: "identity.stem",
      subject: id,
      statement: `Frontmatter id ${declaredId} does not match filename ${address.localId}.`,
    });
  }
  if (envelope.type && !typeMatchesCollection(String(envelope.type), address.className, extraClasses)) {
    findings.push({
      code: "identity.type",
      subject: id,
      statement: `Frontmatter type ${String(envelope.type)} does not match collection class ${address.className}.`,
    });
  }

  const { sections, tables } = splitBody(body);
  const edges = extractEdges(address.corpus, address.scope, id, envelope, sections, body, findings, extraPredicates);
  return {
    address,
    id,
    envelope,
    body,
    raw,
    sections,
    tables,
    edges,
    findings,
    versionId,
    contentHash: contentHash(raw),
    labels: resolveLabels(address, envelope),
  };
}

export function splitBody(body: string): {
  sections: Record<string, string>;
  tables: Record<string, Record<string, string>[]>;
} {
  const buckets: Record<string, string[]> = { _preamble: [] };
  let current = "_preamble";
  for (const line of body.split(/\r?\n/)) {
    const heading = HEADING.exec(line);
    if (heading && heading[1].length === 2) {
      current = heading[2].trim();
      buckets[current] ??= [];
      continue;
    }
    buckets[current] ??= [];
    buckets[current].push(line);
  }
  const sections = Object.fromEntries(
    Object.entries(buckets).map(([name, lines]) => [name, lines.join("\n").trim()]),
  );
  const tables: Record<string, Record<string, string>[]> = {};
  for (const [name, text] of Object.entries(sections)) {
    const rows = parseTable(text);
    if (rows.length) tables[name] = rows;
  }
  return { sections, tables };
}

export function parseTable(text: string): Record<string, string>[] {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => TABLE_ROW.test(line));
  if (rows.length < 2) return [];
  const headers = rows[0]
    .slice(1, -1)
    .split("|")
    .map((cell) => cell.trim());
  const divider = rows[1]
    .slice(1, -1)
    .split("|")
    .every((cell) => /^[-: ]+$/.test(cell.trim()));
  const data = divider ? rows.slice(2) : rows.slice(1);
  const parsed: Record<string, string>[] = [];
  for (const row of data) {
    const cells = row
      .slice(1, -1)
      .split("|")
      .map((cell) => cell.trim());
    if (cells.length !== headers.length) continue;
    parsed.push(Object.fromEntries(headers.map((header, index) => [header, cells[index]])));
  }
  return parsed;
}

function extractEdges(
  corpus: string,
  scope: string,
  subject: string,
  envelope: Record<string, unknown>,
  sections: Record<string, string>,
  body: string,
  findings: Finding[],
  extraPredicates: Iterable<string> = [],
): Edge[] {
  const predicates = predicateSet(extraPredicates);
  const envelopeEdges = new Map<string, Edge>();
  const sectionEdges = new Map<string, Edge>();

  for (const [key, value] of Object.entries(envelope)) {
    if (["id", "type", "name", "status", "schemaVersion", "labels"].includes(key)) continue;
    if (!Array.isArray(value)) continue;
    if (!predicates.has(key)) {
      findings.push({
        code: "schema.closed",
        subject,
        statement: `Envelope key ${key} is not a declared predicate.`,
      });
      continue;
    }
    value.forEach((token, index) => {
      const object = resolveToken(corpus, scope, String(token));
      envelopeEdges.set(`${key}|${object}`, {
        subject,
        relation: key,
        object,
        origin: "frontmatter",
        site: `frontmatter.${key}[${index}]`,
        resolved: true,
        targetNamespace: namespaceFor(object),
      });
    });
  }

  for (const [heading, text] of Object.entries(sections)) {
    if (!predicates.has(heading)) continue;
    linkTargets(text).forEach((token, index) => {
      const object = resolveToken(corpus, scope, token);
      sectionEdges.set(`${heading}|${object}`, {
        subject,
        relation: heading,
        object,
        origin: "body",
        site: `body.${heading}[${index}]`,
        resolved: true,
        targetNamespace: namespaceFor(object),
      });
    });
  }

  const merged = new Map<string, Edge>();
  for (const [key, edge] of envelopeEdges) {
    merged.set(key, edge);
  }
  for (const [key, edge] of sectionEdges) {
    if (merged.has(key)) continue;
    const predicate = key.split("|")[0];
    const envelopeTargets = [...envelopeEdges.keys()]
      .filter((item) => item.startsWith(`${predicate}|`))
      .map((item) => item.split("|")[1]);
    if (envelopeTargets.length && !envelopeTargets.includes(edge.object)) {
      findings.push({
        code: "schema.conflict",
        subject,
        statement: `Body ${predicate} names ${edge.object} and the envelope does not.`,
        evidence: [edge.site],
      });
      continue;
    }
    merged.set(key, edge);
  }

  let wikiIndex = 0;
  for (const match of body.matchAll(WIKILINK)) {
    const object = resolveToken(corpus, scope, match[1]);
    const key = `references|${object}`;
    if (!merged.has(key)) {
      merged.set(key, {
        subject,
        relation: "references",
        object,
        origin: "wikilink",
        site: `body.wikilink[${wikiIndex}]`,
        resolved: true,
      });
    }
    wikiIndex += 1;
  }

  if (corpus === "product") {
    merged.set(`partOf|doc:product:${scope}:${scope}`, {
      subject,
      relation: "partOf",
      object: hubId("product", scope, scope),
      origin: "structural",
      site: "path",
      resolved: true,
    });
  }

  return [...merged.values()];
}

export function resolveToken(corpus: string, scope: string, token: string): string {
  const trimmed = token.trim();
  if (trimmed.startsWith("doc:")) return trimmed;
  if (trimmed.startsWith("foundation:")) {
    const local = trimmed.slice("foundation:".length);
    const foundationScope = local.startsWith("PLAT-") || local.startsWith("STACK-") ? "env-184" : "2026.12";
    // Scope is rewritten later from the product pin when the weave is built.
    return hubId("foundation", foundationScope, local);
  }
  if (trimmed.includes("/")) {
    const name = trimmed.split("/").at(-1) || trimmed;
    const local = name.endsWith(".md") ? name.slice(0, -3) : name;
    if (corpus === "product" && local === "product") return hubId(corpus, scope, scope);
    return hubId(corpus, scope, local);
  }
  if (corpus === "product" && trimmed === "product") return hubId(corpus, scope, scope);
  return hubId(corpus, scope, trimmed);
}

function namespaceFor(object: string): string | undefined {
  if (object.startsWith("doc:foundation:env-") || object.includes(":PLAT-")) {
    const scope = object.split(":")[2];
    return `platform-${scope}`;
  }
  if (object.startsWith("doc:foundation:")) {
    return `foundation-${object.split(":")[2]}`;
  }
  return undefined;
}

function linkTargets(text: string): string[] {
  const targets: string[] = [];
  for (const match of text.matchAll(MDLINK)) {
    const href = match[2].trim();
    targets.push(tokenFromHref(href) || match[1].split("·")[0].trim());
  }
  for (const line of text.split(/\r?\n/)) {
    const stripped = line.trim();
    if (stripped.startsWith("- ") && !stripped.includes("](")) {
      const token = stripped.slice(2).trim().split(/\s+/)[0];
      if (token) targets.push(token);
    }
  }
  return targets.filter(Boolean);
}

function tokenFromHref(href: string): string | null {
  const clean = href.split("#")[0];
  if (clean.startsWith("foundation:")) return clean;
  const name = clean.split("/").at(-1) || "";
  if (name === "product.md") return null;
  if (name.endsWith(".md")) return name.slice(0, -3);
  return name || null;
}

export function applyLink(raw: string, predicate: string, target: string): string {
  const match = FRONTMATTER.exec(raw);
  if (!match) {
    throw new Error("Document is missing YAML frontmatter.");
  }
  const envelope = (YAML.parse(match[1]) ?? {}) as Record<string, unknown>;
  const current = Array.isArray(envelope[predicate]) ? envelope[predicate].map(String) : [];
  if (!current.includes(target)) current.push(target);
  envelope[predicate] = current;
  const yaml = YAML.stringify(envelope).trimEnd();
  let body = match[2];
  const heading = new RegExp(`^## ${predicate}\\s*$`, "m");
  if (!heading.test(body)) {
    body = `${body.trimEnd()}\n\n## ${predicate}\n\n- ${target}\n`;
  } else if (!body.includes(target)) {
    body = body.replace(heading, `## ${predicate}\n\n- ${target}`);
  }
  return `---\n${yaml}\n---\n${body.startsWith("\n") ? body : `\n${body}`}`;
}
