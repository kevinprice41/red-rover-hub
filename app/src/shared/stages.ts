export const STAGES = {
  discovery: {
    id: "discovery",
    name: "Product discovery and requirements",
    agent: "AGT-DISCOVERY",
    harnessId: "factory.discovery",
    workflow: "WFL-DISCOVERY",
    reads: ["product", "clients", "industries", "policies", "organizations", "groups", "users", "roles", "permissions", "features", "objectives", "journeys", "interactions", "preferences", "outcomes", "discovery", "evidence", "requirements", "observations", "implementations"],
    writes: ["clients", "industries", "policies", "organizations", "groups", "users", "roles", "permissions", "features", "objectives", "journeys", "interactions", "preferences", "outcomes", "discovery", "evidence", "requirements"],
    foundation: [] as string[],
    registryKinds: ["agent", "skill", "tool"],
    predicates: ["operatesIn", "holds", "represents", "appliesTo", "derivedFrom", "constrains", "informs", "belongsTo", "memberOf", "assumes", "grants", "interactsWith", "provides", "supports", "experiences", "prefers", "resultsIn"],
  },
  design: {
    id: "design",
    name: "Product design",
    agent: "AGT-DESIGN",
    harnessId: "factory.design",
    workflow: "WFL-DESIGN",
    reads: ["product", "clients", "industries", "policies", "organizations", "groups", "users", "roles", "permissions", "features", "objectives", "journeys", "interactions", "preferences", "outcomes", "requirements", "discovery", "evidence", "design-system", "product-design", "components", "registry/components"],
    writes: ["product-design", "components"],
    foundation: ["design-system"],
    registryKinds: ["agent", "skill", "tool", "component"],
    predicates: ["specifies", "uses", "extends", "realizes"],
  },
  architecture: {
    id: "architecture",
    name: "Product architecture",
    agent: "AGT-ARCHITECTURE",
    harnessId: "factory.architecture",
    workflow: "WFL-ARCHITECTURE",
    reads: [
      "product",
      "clients",
      "industries",
      "policies",
      "organizations",
      "groups",
      "users",
      "roles",
      "permissions",
      "features",
      "objectives",
      "journeys",
      "interactions",
      "preferences",
      "outcomes",
      "requirements",
      "product-design",
      "components",
      "architecture",
      "specifications",
      "interfaces",
      "domain",
      "services",
    ],
    writes: ["architecture", "specifications", "interfaces", "domain", "services"],
    foundation: ["decisions", "stack", "contracts"],
    registryKinds: ["agent", "skill", "tool", "solution"],
    predicates: ["informedBy", "conformsTo", "governs", "constrains", "constrainedBy", "allocatedTo", "usesTechnology", "realizes", "realizedBy", "specifies"],
  },
} as const;

export type StageId = keyof typeof STAGES;

export function isStageId(value: string): value is StageId {
  return value in STAGES;
}

export function stageContract(stage: string) {
  if (!isStageId(stage)) {
    throw new Error(`stage must be one of ${Object.keys(STAGES).join(", ")}`);
  }
  return STAGES[stage];
}

export function collectionsFor(stage: string, write = false): Set<string> {
  const contract = stageContract(stage);
  const names = new Set<string>(write ? contract.writes : contract.reads);
  if (!write) {
    for (const item of contract.foundation) names.add(item);
  }
  return names;
}

export function documentInStage(
  collection: string,
  corpus: string,
  stage: string,
  envelopeStage?: unknown,
): boolean {
  const allowed = collectionsFor(stage);
  if (allowed.has(collection)) return true;
  if (corpus === "foundation" && allowed.has(collection)) return true;
  return String(envelopeStage || "") === stage;
}
