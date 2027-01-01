import { createRemoteJWKSet, jwtVerify } from "jose";
import type { Settings } from "./config.js";

export type Access = {
  sub: string;
  actions: Set<string>;
  grants: string[];
  denies: string[];
};

export type Caller = {
  subject: string;
  environmentId: string;
  products: Set<string>;
  token: string;
  access: Access;
};

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

export function localAccess(): Access {
  return {
    sub: "local",
    actions: new Set(["read", "query", "write", "run", "admin"]),
    grants: ["rr"],
    denies: [],
  };
}

export function covers(rule: string, label: string): boolean {
  return label === rule || label.startsWith(`${rule}:`);
}

export function longestMatch(rules: string[], label: string): string | null {
  const matched = rules.filter((rule) => covers(rule, label));
  if (!matched.length) return null;
  return matched.reduce((best, rule) => (rule.length > best.length ? rule : best));
}

export function grantFor(grants: string[], label: string): string | null {
  const covering = longestMatch(grants, label);
  const nested = grants.filter((grant) => grant === label || grant.startsWith(`${label}:`));
  const nestedGrant = nested.length ? nested.reduce((best, rule) => (rule.length > best.length ? rule : best)) : null;
  if (covering && nestedGrant) return covering.length >= nestedGrant.length ? covering : nestedGrant;
  return covering || nestedGrant;
}

export function labelAllowed(access: Access, label: string): boolean {
  const grant = grantFor(access.grants, label);
  const deny = longestMatch(access.denies, label);
  if (!grant) return false;
  if (deny && deny.length >= grant.length) return false;
  return true;
}

export function allowed(access: Access, action: string, labels: string[]): boolean {
  if (!access.actions.has(action)) return false;
  return labels.every((label) => labelAllowed(access, label));
}

export function authorize(access: Access, action: string, labels: string[]): void {
  if (!allowed(access, action, labels)) {
    throw httpError(403, "caller access does not cover the requested labels");
  }
}

export async function authenticate(settings: Settings, authorization: string | undefined): Promise<Caller> {
  if (!settings.requireAuth) {
    return {
      subject: "local",
      environmentId: settings.environmentId,
      products: new Set(["*"]),
      token: "",
      access: localAccess(),
    };
  }
  if (!authorization || !authorization.toLowerCase().startsWith("bearer ")) {
    throw httpError(401, "missing bearer token");
  }
  const token = authorization.slice(authorization.indexOf(" ") + 1).trim();
  const claims = await verifyToken(settings, token);
  const environment = String(claims.environment || claims["red-rover:environment"] || "");
  if (environment && environment !== settings.environmentId) {
    throw httpError(403, "environment mismatch");
  }
  const raw = claims.products ?? claims.product_scope ?? [];
  const products = Array.isArray(raw)
    ? raw.map(String)
    : String(raw)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
  const subject = String(claims.sub || "unknown");
  const access = await loadAccess(settings, subject, token);
  return {
    subject,
    environmentId: environment || settings.environmentId,
    products: new Set(products),
    token,
    access,
  };
}

export function authorizeProduct(caller: Caller, productId: string): void {
  if (caller.products.has("*") || caller.products.has(productId) || caller.products.size === 0) return;
  throw httpError(403, "product scope does not include the requested product");
}

export function httpError(status: number, message: string): Error {
  return Object.assign(new Error(message), { status });
}

async function verifyToken(settings: Settings, token: string): Promise<Record<string, unknown>> {
  if (!settings.issuerUrl) throw httpError(401, "issuer is required");
  const jwksUrl = settings.jwksUrl || `${settings.issuerUrl}/protocol/openid-connect/certs`;
  let jwks = jwksCache.get(jwksUrl);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(jwksUrl));
    jwksCache.set(jwksUrl, jwks);
  }
  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: settings.issuerUrl,
      audience: settings.audience,
      algorithms: ["RS256"],
    });
    return payload as Record<string, unknown>;
  } catch {
    throw httpError(401, "invalid bearer token");
  }
}

export async function loadAccess(settings: Settings, sub: string, token: string): Promise<Access> {
  if (!settings.rbacUrl) throw httpError(503, "RBAC_URL is required");
  const response = await fetch(`${settings.rbacUrl}/v1/subjects/${encodeURIComponent(sub)}/access`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  if (response.status === 401) throw httpError(401, "rbac rejected the caller token");
  if (!response.ok) throw httpError(503, "rbac access resolve failed");
  const body = (await response.json()) as { sub?: string; actions?: string[]; grants?: string[]; denies?: string[] };
  return {
    sub: String(body.sub || sub),
    actions: new Set((body.actions || []).map(String)),
    grants: (body.grants || []).map(String),
    denies: (body.denies || []).map(String),
  };
}
