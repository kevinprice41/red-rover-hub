import type { Coverage, Finding, UpdateItem } from "../shared/model.js";
import type { Weave } from "./weave.js";

export function planUpdates(weave: Weave, productId: string, coverage: Coverage, findings: Finding[]): UpdateItem[] {
  const items: UpdateItem[] = [];
  const flows = weave.documents.filter((doc) => doc.address.className === "DesignFlow" && doc.address.scope === productId);
  const tests = weave.documents.filter((doc) => doc.address.className === "TestEvidence" && doc.address.scope === productId);
  const decisions = weave.documents.filter(
    (doc) => doc.address.className === "ArchitectureDecision" && doc.address.scope === productId,
  );

  for (const id of coverage.unmetRequirements) {
    const local = id.split(":").at(-1) || id;
    items.push({
      id: `unmet:${id}`,
      kind: "unmet-requirement",
      title: `${local} has no flow`,
      statement: "Add satisfies on a DesignFlow. The requirement does not write the inverse.",
      ownerKey: flows[0]?.address.key,
      ownerId: flows[0]?.id,
      predicate: "satisfies",
      target: local,
    });
  }
  for (const id of coverage.unverifiedRequirements) {
    const local = id.split(":").at(-1) || id;
    items.push({
      id: `unverified:${id}`,
      kind: "unverified-requirement",
      title: `${local} has no test`,
      statement: "Add verifies on a TestEvidence document, either the requirement or an acceptance row.",
      ownerKey: tests[0]?.address.key,
      ownerId: tests[0]?.id,
      predicate: "verifies",
      target: local,
    });
  }
  for (const id of coverage.unappliedDecisions) {
    const local = id.split(":").at(-1) || id;
    items.push({
      id: `unapplied:${id}`,
      kind: "unapplied-decision",
      title: `${local} has no conforming product decision`,
      statement: "Add conformsTo on a product ArchitectureDecision. Foundation files stay free of product ids.",
      ownerKey: decisions[0]?.address.key,
      ownerId: decisions[0]?.id,
      predicate: "conformsTo",
      target: `foundation:${local}`,
    });
  }
  for (const finding of findings) {
    const owner = weave.byId.get(finding.subject);
    items.push({
      id: `finding:${finding.code}:${finding.subject}`,
      kind: finding.code,
      title: finding.code,
      statement: finding.statement,
      ownerKey: owner?.address.key,
      ownerId: owner?.id,
    });
  }
  return items;
}
