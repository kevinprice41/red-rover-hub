import {
  FOUNDATION_COLLECTIONS,
  FOUNDATION_REGISTRY_COLLECTIONS,
  PRODUCT_COLLECTIONS,
  PRODUCT_REGISTRY_COLLECTIONS,
  type Address,
} from "../shared/model.js";

export function hubId(corpus: string, scope: string, localId: string): string {
  return `doc:${corpus}:${scope}:${localId}`;
}

export function parseKey(key: string): Address | null {
  const clean = key.replace(/^\/+/, "");
  if (clean.endsWith("README.md")) return null;
  if (clean.startsWith("documentation/projections/")) return null;
  const parts = clean.split("/");
  if (parts[0] !== "documentation" || parts.length < 3) return null;

  if (parts[1] === "foundation" && parts.length >= 4) {
    if (parts[2] === "platform" && parts.length === 6 && parts[4] === "contracts") {
      const filename = parts[5];
      if (!filename.endsWith(".md")) return null;
      const localId = filename.slice(0, -3);
      return {
        corpus: "foundation",
        scope: parts[3],
        collection: "contracts",
        localId,
        className: "Capability",
        key: clean,
      };
    }
    if (parts[3] === "ontology" || parts.at(-1) === "manifest.yaml") return null;
    if (parts[2] === "platform" && parts.length === 7 && parts[4] === "registry") {
      const filename = parts[6];
      if (!filename.endsWith(".md")) return null;
      const className = FOUNDATION_REGISTRY_COLLECTIONS[parts[5]];
      if (!className) return null;
      return {
        corpus: "foundation",
        scope: parts[3],
        collection: `registry/${parts[5]}`,
        localId: filename.slice(0, -3),
        className,
        key: clean,
      };
    }
    if (parts.length === 6 && parts[3] === "registry") {
      const filename = parts[5];
      if (!filename.endsWith(".md")) return null;
      const className = FOUNDATION_REGISTRY_COLLECTIONS[parts[4]];
      if (!className) return null;
      return {
        corpus: "foundation",
        scope: parts[2],
        collection: `registry/${parts[4]}`,
        localId: filename.slice(0, -3),
        className,
        key: clean,
      };
    }
    if (parts.length !== 5 || !parts[4].endsWith(".md")) return null;
    const className = FOUNDATION_COLLECTIONS[parts[3]];
    if (!className) return null;
    return {
      corpus: "foundation",
      scope: parts[2],
      collection: parts[3],
      localId: parts[4].slice(0, -3),
      className,
      key: clean,
    };
  }

  if (parts[1] === "products" && parts.length >= 4) {
    const productId = parts[2];
    if (parts.length === 4 && parts[3] === "product.md") {
      return {
        corpus: "product",
        scope: productId,
        collection: "product",
        localId: productId,
        className: "Product",
        key: clean,
      };
    }
    if (parts.length === 6 && parts[3] === "registry") {
      const filename = parts[5];
      if (!filename.endsWith(".md")) return null;
      const className = PRODUCT_REGISTRY_COLLECTIONS[parts[4]];
      if (!className) return null;
      return {
        corpus: "product",
        scope: productId,
        collection: `registry/${parts[4]}`,
        localId: filename.slice(0, -3),
        className,
        key: clean,
      };
    }
    if (parts.length !== 5 || !parts[4].endsWith(".md")) return null;
    const className = PRODUCT_COLLECTIONS[parts[3]];
    if (!className) return null;
    return {
      corpus: "product",
      scope: productId,
      collection: parts[3],
      localId: parts[4].slice(0, -3),
      className,
      key: clean,
    };
  }
  return null;
}

export function isProductWrite(key: string, productId?: string): boolean {
  const address = parseKey(key);
  if (!address || address.corpus !== "product") return false;
  if (productId && address.scope !== productId) return false;
  return true;
}
