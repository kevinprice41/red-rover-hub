export const FACTORY_PREDICATES = [
  "supports",
  "supportedBy",
  "cites",
  "satisfies",
  "uses",
  "extends",
  "realizedBy",
  "informs",
  "informedBy",
  "conformsTo",
  "guides",
  "constrainedBy",
  "realizes",
  "implements",
  "dependsOn",
  "implementsSpec",
  "verifies",
  "guidedBy",
  "shipsIn",
  "measuredBy",
  "allocatedTo",
  "runsOn",
  "targets",
  "partOf",
  "references",
] as const;

export type Predicate = (typeof FACTORY_PREDICATES)[number];

export const FOUNDATION_COLLECTIONS: Record<string, string> = {
  decisions: "PlatformDecision",
  stack: "StackContract",
  sdlc: "Workflow",
  "design-system": "Primitive",
  contracts: "StackContract",
};

export const PRODUCT_COLLECTIONS: Record<string, string> = {
  discovery: "DiscoveryRun",
  evidence: "SourceEvidence",
  requirements: "Requirement",
  "product-design": "DesignFlow",
  components: "ComponentContract",
  domain: "DomainOperation",
  services: "Service",
  architecture: "ArchitectureDecision",
  specifications: "Specification",
  work: "BuildTask",
  "code-symbols": "CodeSymbol",
  tests: "TestEvidence",
  changes: "Change",
  releases: "Release",
  signals: "ProductionSignal",
};

export const FOUNDATION_HOPS = new Set(["conformsTo", "runsOn", "extends", "constrainedBy"]);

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
