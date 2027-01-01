export const FACTORY_PREDICATES = [
  "specifies",
  "realizes",
  "implements",
  "verifies",
  "dependsOn",
  "constrains",
  "constrainedBy",
  "governs",
  "conformsTo",
  "usesTechnology",
  "deployedTo",
  "emitsTelemetry",
  "storedIn",
  "observedBy",
  "securedBy",
  "derivedFrom",
  "supersedes",
  "decomposesInto",
  "partOf",
  "references",
  "uses",
  "extends",
  "allocatedTo",
  "shipsIn",
  "operatesIn",
  "holds",
  "appliesTo",
  "realizedBy",
  "informedBy",
  "informs",
  "guidedBy",
  "enhances",
  "employs",
  "maySelect",
  "permits",
  "targets",
  "belongsTo",
  "memberOf",
  "assumes",
  "grants",
  "interactsWith",
  "provides",
  "supports",
  "represents",
  "experiences",
  "prefers",
  "resultsIn",
] as const;

export type Predicate = (typeof FACTORY_PREDICATES)[number];

export const FOUNDATION_COLLECTIONS: Record<string, string> = {
  decisions: "Decision",
  stack: "Capability",
  sdlc: "Workflow",
  "design-system": "Component",
  contracts: "Capability",
};

export const PRODUCT_COLLECTIONS: Record<string, string> = {
  "design-system": "DesignSystem",
  clients: "Client",
  industries: "Industry",
  policies: "Policy",
  organizations: "Organization",
  groups: "Group",
  users: "User",
  roles: "Role",
  permissions: "Permission",
  features: "Feature",
  objectives: "Objective",
  journeys: "Journey",
  interactions: "Interaction",
  preferences: "Preference",
  outcomes: "Outcome",
  discovery: "DiscoveryRun",
  evidence: "SourceEvidence",
  requirements: "Requirement",
  "product-design": "DesignFlow",
  components: "Component",
  domain: "DomainOperation",
  services: "Service",
  architecture: "Decision",
  specifications: "Specification",
  interfaces: "Interface",
  work: "BuildTask",
  implementations: "Implementation",
  verifications: "Verification",
  changes: "Change",
  releases: "Release",
  observations: "Observation",
};

export const FOUNDATION_REGISTRY_COLLECTIONS: Record<string, string> = {
  components: "Component",
  agents: "Agent",
  skills: "Skill",
  solutions: "Capability",
  tools: "Tool",
  workflows: "RegistryWorkflow",
  scripts: "Script",
};

export const PRODUCT_REGISTRY_COLLECTIONS: Record<string, string> = {
  components: "Component",
  agents: "Agent",
  skills: "Skill",
  tools: "Tool",
  workflows: "RegistryWorkflow",
  scripts: "Script",
};

export const FOUNDATION_HOPS = new Set([
  "conformsTo",
  "usesTechnology",
  "extends",
  "constrainedBy",
  "constrains",
  "deployedTo",
  "employs",
  "enhances",
  "maySelect",
  "permits",
]);

export const TRACE_PREDICATES = FACTORY_PREDICATES.filter(
  (predicate) => predicate !== "partOf" && predicate !== "references",
);

export type Address = {
  corpus: "foundation" | "product";
  scope: string;
  collection: string;
  localId: string;
  className: string;
  key: string;
};

export type Edge = {
  subject: string;
  relation: string;
  object: string;
  origin: string;
  site: string;
  resolved: boolean;
  targetNamespace?: string;
};

export type Finding = {
  code: string;
  subject: string;
  statement: string;
  evidence?: string[];
};

export type ParsedDocument = {
  address: Address;
  id: string;
  envelope: Record<string, unknown>;
  body: string;
  raw: string;
  sections: Record<string, string>;
  tables: Record<string, Record<string, string>[]>;
  edges: Edge[];
  findings: Finding[];
  versionId: string;
  contentHash: string;
  labels: string[];
};

export type LibraryDocument = {
  key: string;
  id: string;
  localId: string;
  type: string;
  name: string;
  status: string;
  collection: string;
};

export type Coverage = {
  unmetRequirements: string[];
  unverifiedRequirements: string[];
  unappliedDecisions: string[];
  digestMismatches: Finding[];
};

export type UpdateItem = {
  id: string;
  kind: string;
  title: string;
  statement: string;
  ownerKey?: string;
  ownerId?: string;
  predicate?: string;
  target?: string;
};

export type GraphSource = "gateway" | "draft";
