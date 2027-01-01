import type { Address } from "../shared/model.js";

export function defaultLabels(address: Address): string[] {
  if (address.corpus === "foundation") {
    const labels = [
      "rr:foundation",
      "rr:foundation:hub",
      `rr:foundation:hub:${address.collection}`,
      "rr:class:internal",
    ];
    if (address.collection.startsWith("registry/")) {
      labels.push(`rr:foundation:registry:${address.collection.slice("registry/".length)}`);
    }
    return labels;
  }
  const labels = [
    `rr:product:${address.scope}`,
    `rr:product:${address.scope}:hub`,
    `rr:product:${address.scope}:hub:${address.collection}`,
    "rr:class:product",
  ];
  if (address.collection.startsWith("registry/")) {
    labels.push(`rr:product:${address.scope}:registry:${address.collection.slice("registry/".length)}`);
  }
  return labels;
}

export function resolveLabels(address: Address, envelope: Record<string, unknown>): string[] {
  const extra = Array.isArray(envelope.labels) ? envelope.labels.map(String) : [];
  const seen: string[] = [];
  for (const label of [...defaultLabels(address), ...extra]) {
    if (label && !seen.includes(label)) seen.push(label);
  }
  return seen;
}
