import type { Settings } from "./config.js";

export type Caller = {
  subject: string;
  environmentId: string;
  products: Set<string>;
};

export function authenticate(settings: Settings, authorization: string | undefined): Caller {
  if (!settings.requireAuth) {
    return { subject: "local", environmentId: settings.environmentId, products: new Set(["*"]) };
  }
  if (!authorization || !authorization.toLowerCase().startsWith("bearer ")) {
    throw httpError(401, "missing bearer token");
  }
  const token = authorization.slice(authorization.indexOf(" ") + 1).trim();
  const claims = decodeClaims(token);
  if (settings.issuerUrl && claims.iss !== settings.issuerUrl) {
    throw httpError(401, "issuer mismatch");
  }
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
  return {
    subject: String(claims.sub || "unknown"),
    environmentId: environment || settings.environmentId,
    products: new Set(products),
  };
}

export function authorizeProduct(caller: Caller, productId: string): void {
  if (caller.products.has("*") || caller.products.has(productId)) return;
  throw httpError(403, "product scope does not include the requested product");
}

export function httpError(status: number, message: string): Error {
  return Object.assign(new Error(message), { status });
}

function decodeClaims(token: string): Record<string, unknown> {
  const payload = token.split(".")[1];
  if (!payload) throw httpError(401, "malformed bearer token");
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    throw httpError(401, "malformed bearer token");
  }
}
