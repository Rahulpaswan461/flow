import type { DiagramLevel, DiagramType } from "@flow-diagram/schema";
import type { ElkExtendedEdge, ElkNode } from "elkjs/lib/elk-api";

export const NODE_WIDTH = 256;
export const NODE_HEIGHT = 108;

export interface Point {
  x: number;
  y: number;
}

export interface LaidOutEdge {
  id: string;
  points: Point[];
  label?: { x: number; y: number; width: number; height: number } | undefined;
}

export interface LevelLayout {
  positions: Record<string, Point>;
  edges: Record<string, LaidOutEdge>;
  width: number;
  height: number;
}

type Direction = "DOWN" | "RIGHT";

/** Preferred flow direction per diagram type; used to break ties. */
const DIRECTION: Record<DiagramType, Direction> = {
  flowchart: "DOWN",
  architecture: "RIGHT",
  sequence: "RIGHT",
  concept: "RIGHT",
};

/** Rough width of an edge label pill so ELK reserves space for it. */
const labelWidth = (text: string) => Math.ceil(text.length * 6.4) + 18;
const LABEL_HEIGHT = 22;

type ElkInstance = { layout: (graph: ElkNode) => Promise<ElkNode> };
let elkPromise: Promise<ElkInstance> | null = null;

/** elkjs is ~1.5 MB, so it is loaded on first use, in the browser only. */
function getElk(): Promise<ElkInstance> {
  elkPromise ??= import("elkjs/lib/elk.bundled.js").then(({ default: ELK }) => new ELK());
  return elkPromise;
}

/** Width ÷ height of the canvas the layout should fill (65% panel on a laptop). */
const TARGET_ASPECT = 1.3;

/**
 * Deterministic layered layout. ELK places nodes, routes edges orthogonally
 * around them, and positions labels, so nothing overlaps. Both directions are
 * tried and the one whose shape best fits the canvas wins, so wide graphs
 * don't render tiny. Same input, same output, every time.
 */
export async function layoutLevel(level: DiagramLevel): Promise<LevelLayout> {
  const preferred = DIRECTION[level.meta.diagramType];
  const other: Direction = preferred === "DOWN" ? "RIGHT" : "DOWN";
  const [a, b] = await Promise.all([runElk(level, preferred), runElk(level, other)]);
  const misfit = (l: LevelLayout) => Math.abs(Math.log((l.width || 1) / (l.height || 1) / TARGET_ASPECT));
  // Prefer the type's natural direction unless the other fits clearly better.
  return misfit(b) < misfit(a) * 0.75 ? b : a;
}

async function runElk(level: DiagramLevel, direction: Direction): Promise<LevelLayout> {
  const elk = await getElk();
  const graph: ElkNode = {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": direction,
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.json.edgeCoords": "ROOT",
      "elk.json.shapeCoords": "ROOT",
      "elk.layered.spacing.nodeNodeBetweenLayers": "64",
      "elk.spacing.nodeNode": "40",
      "elk.spacing.edgeNode": "28",
      "elk.spacing.edgeEdge": "18",
      "elk.spacing.edgeLabel": "6",
      "elk.layered.spacing.edgeNodeBetweenLayers": "20",
      "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
      "elk.layered.crossingMinimization.strategy": "LAYER_SWEEP",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
      "elk.layered.cycleBreaking.strategy": "MODEL_ORDER",
      "elk.edgeLabels.inline": "false",
      "elk.layered.edgeLabels.sideSelection": "SMART_DOWN",
      "elk.randomSeed": "1",
    },
    children: level.nodes.map((n) => ({ id: n.id, width: NODE_WIDTH, height: NODE_HEIGHT })),
    edges: level.edges.map<ElkExtendedEdge>((e) => ({
      id: e.id,
      sources: [e.source],
      targets: [e.target],
      ...(e.label
        ? {
            labels: [
              {
                text: e.label,
                width: labelWidth(e.label),
                height: LABEL_HEIGHT,
                layoutOptions: { "elk.edgeLabels.placement": "CENTER" },
              },
            ],
          }
        : {}),
    })),
  };

  const result = await elk.layout(graph);

  const positions: Record<string, Point> = {};
  for (const child of result.children ?? []) {
    positions[child.id] = { x: child.x ?? 0, y: child.y ?? 0 };
  }

  const edges: Record<string, LaidOutEdge> = {};
  for (const edge of (result.edges ?? []) as ElkExtendedEdge[]) {
    const section = edge.sections?.[0];
    if (!section) continue;
    const label = edge.labels?.[0];
    edges[edge.id] = {
      id: edge.id,
      points: [section.startPoint, ...(section.bendPoints ?? []), section.endPoint],
      label: label
        ? { x: label.x ?? 0, y: label.y ?? 0, width: label.width ?? 0, height: label.height ?? LABEL_HEIGHT }
        : undefined,
    };
  }

  return { positions, edges, width: result.width ?? 0, height: result.height ?? 0 };
}

/** SVG path through orthogonal points with rounded corners. */
export function roundedPath(points: Point[], radius = 10): string {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  let d = `M ${first!.x} ${first!.y}`;
  for (let i = 0; i < rest.length; i++) {
    const curr = rest[i]!;
    const prev = points[i]!;
    const next = rest[i + 1];
    if (!next) {
      d += ` L ${curr.x} ${curr.y}`;
      break;
    }
    const inLen = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const outLen = Math.hypot(next.x - curr.x, next.y - curr.y);
    const r = Math.min(radius, inLen / 2, outLen / 2);
    const inX = curr.x - ((curr.x - prev.x) / (inLen || 1)) * r;
    const inY = curr.y - ((curr.y - prev.y) / (inLen || 1)) * r;
    const outX = curr.x + ((next.x - curr.x) / (outLen || 1)) * r;
    const outY = curr.y + ((next.y - curr.y) / (outLen || 1)) * r;
    d += ` L ${inX} ${inY} Q ${curr.x} ${curr.y} ${outX} ${outY}`;
  }
  return d;
}

/** Midpoint along a polyline, for edges whose label ELK did not place. */
export function polylineMidpoint(points: Point[]): Point {
  const segs = points.slice(1).map((p, i) => Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y));
  let remaining = segs.reduce((a, b) => a + b, 0) / 2;
  for (let i = 0; i < segs.length; i++) {
    const len = segs[i]!;
    if (remaining <= len) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const t = len ? remaining / len : 0;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    remaining -= len;
  }
  return points[0] ?? { x: 0, y: 0 };
}
