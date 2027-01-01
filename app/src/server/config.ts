import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../..");

export type Settings = {
  port: number;
  lakeRoot: string;
  foundationBucket: string;
  productBucket: string;
  gatewayUrl: string;
  projectorUrl: string;
  environmentId: string;
  issuerUrl: string;
  jwksUrl: string;
  audience: string;
  rbacUrl: string;
  requireAuth: boolean;
  docsRoot: string;
  webRoot: string;
};

export function loadSettings(): Settings {
  const lakeRoot = process.env.LAKE_ROOT
    ? path.resolve(process.env.LAKE_ROOT)
    : path.join(repoRoot, "corpus");
  return {
    port: Number(process.env.PORT || 4177),
    lakeRoot,
    foundationBucket: process.env.FOUNDATION_BUCKET || "",
    productBucket: process.env.PRODUCT_BUCKET || "",
    gatewayUrl: (process.env.GATEWAY_URL || "").replace(/\/$/, ""),
    projectorUrl: (process.env.PROJECTOR_URL || "").replace(/\/$/, ""),
    environmentId: process.env.ENVIRONMENT_ID || "local",
    issuerUrl: (process.env.ISSUER_URL || "").replace(/\/$/, ""),
    jwksUrl: (process.env.JWKS_URL || "").replace(/\/$/, ""),
    audience: process.env.TOKEN_AUDIENCE || "document-hub",
    rbacUrl: (process.env.RBAC_URL || "http://rbac.foundations.svc:8080").replace(/\/$/, ""),
    requireAuth: process.env.REQUIRE_AUTH === "true",
    docsRoot: path.join(repoRoot, ".docs"),
    webRoot: path.join(here, "../../dist/web"),
  };
}

export function usesS3(settings: Settings): boolean {
  return Boolean(settings.foundationBucket || settings.productBucket);
}
