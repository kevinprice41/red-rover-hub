import { useMemo, useState } from "react";
import type { ProductGraph } from "./api";

const COLUMNS: string[][] = [
  ["Organization", "Group", "User", "RecordOwnerUser", "CancelOwnerUser", "Role", "Permission", "Client", "Industry", "Policy"],
  ["SourceEvidence", "DiscoveryRun", "Objective", "Feature", "Journey"],
  ["Requirement", "Acceptance", "Interaction", "Preference", "Outcome"],
  ["DesignFlow", "DomainOperation", "Service"],
  ["Decision", "Specification", "Interface"],
  ["Component", "Implementation", "BuildTask", "Verification"],
  ["Change", "Release", "Observation"],
  ["Agent", "Skill", "Tool", "Script", "RegistryWorkflow", "Record"],
];

const NODE_W = 156;
const NODE_H = 46;
const COL_GAP = 92;
const ROW_GAP = 18;
const PAD_X = 28;
const PAD_Y = 28;

type Placed = ProductGraph["nodes"][number] & { x: number; y: number; column: number };

function columnFor(node: ProductGraph["nodes"][number]) {
  if (node.corpus === "foundation") return COLUMNS.length;
  const index = COLUMNS.findIndex((group) => group.includes(node.type));
  return index === -1 ? COLUMNS.length - 1 : index;
}

function place(nodes: ProductGraph["nodes"]): Placed[] {
  const buckets = new Map<number, ProductGraph["nodes"]>();
  for (const node of nodes) {
    const column = columnFor(node);
    const list = buckets.get(column) || [];
    list.push(node);
    buckets.set(column, list);
  }
  const used = [...buckets.keys()].sort((left, right) => left - right);
  const placed: Placed[] = [];
  used.forEach((sourceColumn, column) => {
    const list = buckets.get(sourceColumn) || [];
    list.sort((left, right) => left.localId.localeCompare(right.localId));
    list.forEach((node, row) => {
      placed.push({
        ...node,
        column,
        x: PAD_X + column * (NODE_W + COL_GAP),
        y: PAD_Y + row * (NODE_H + ROW_GAP),
      });
    });
  });
  return placed;
}

function edgePath(from: Placed, to: Placed) {
  const startX = from.column <= to.column ? from.x + NODE_W : from.x;
  const endX = from.column <= to.column ? to.x : to.x + NODE_W;
  const startY = from.y + NODE_H / 2;
  const endY = to.y + NODE_H / 2;
  const midX = (startX + endX) / 2;
  return `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;
}

export function GraphView({ graph }: { graph: ProductGraph }) {
  const [selected, setSelected] = useState<string | null>(null);
  const placed = useMemo(() => place(graph.nodes), [graph.nodes]);
  const byId = useMemo(() => new Map(placed.map((node) => [node.id, node])), [placed]);
  const columns = Math.max(1, ...placed.map((node) => node.column + 1));
  const width = PAD_X * 2 + columns * NODE_W + Math.max(0, columns - 1) * COL_GAP;
  const height = PAD_Y * 2 + Math.max(NODE_H, ...placed.map((node) => node.y + NODE_H - PAD_Y));
  const selectedNode = selected ? byId.get(selected) : null;
  const selectedEdges = graph.edges.filter((edge) => edge.subject === selected || edge.object === selected);

  return (
    <div className="graph-board">
      <svg className="graph-canvas" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMinYMin meet" role="img" aria-label={`${graph.productId} document graph`}>
        {graph.edges.map((edge) => {
          const from = byId.get(edge.subject);
          const to = byId.get(edge.object);
          if (!from || !to) return null;
          const active = !selected || edge.subject === selected || edge.object === selected;
          const midX = (from.x + to.x + NODE_W) / 2;
          const midY = (from.y + to.y + NODE_H) / 2;
          return (
            <g key={`${edge.subject}-${edge.relation}-${edge.object}`} className={active ? "graph-edge" : "graph-edge is-dim"}>
              <path d={edgePath(from, to)} />
              {selected && active ? (
                <text x={midX} y={midY - 6} textAnchor="middle">
                  {edge.relation}
                </text>
              ) : null}
            </g>
          );
        })}
        {placed.map((node) => {
          const active = !selected || node.id === selected || selectedEdges.some((edge) => edge.subject === node.id || edge.object === node.id);
          return (
            <g
              key={node.id}
              className={`graph-node ${node.corpus}${selected === node.id ? " is-selected" : ""}${active ? "" : " is-dim"}`}
              transform={`translate(${node.x} ${node.y})`}
              onClick={() => setSelected(node.id === selected ? null : node.id)}
            >
              <rect width={NODE_W} height={NODE_H} rx="10" />
              <text className="graph-node-id" x="12" y="18">{node.localId}</text>
              <text className="graph-node-name" x="12" y="34">{node.name.length > 22 ? `${node.name.slice(0, 21)}…` : node.name}</text>
            </g>
          );
        })}
      </svg>
      <aside className="graph-detail">
        {selectedNode ? (
          <>
            <p className="kicker">{selectedNode.type}</p>
            <h2>{selectedNode.name}</h2>
            <p className="muted">{selectedNode.id}</p>
            {selectedNode.key ? <p><a href={`#/document/${encodeURIComponent(selectedNode.key)}`}>Open document</a></p> : null}
            <ul className="edges">
              {selectedEdges.map((edge) => (
                <li key={`${edge.subject}-${edge.relation}-${edge.object}`}>
                  <code>{edge.subject.split(":").at(-1)}</code>
                  <span>{edge.relation}</span>
                  <code>{edge.object.split(":").at(-1)}</code>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <h2>{graph.nodes.length} documents</h2>
            <p className="muted">{graph.edges.length} links · {graph.source}</p>
            <p className="muted">Select a document to see its links. Open it from there.</p>
          </>
        )}
      </aside>
    </div>
  );
}
