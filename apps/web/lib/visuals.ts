import type { DataFlowType, DiagramNode, NodeType } from "@flow-diagram/schema";
import {
  Box,
  Brain,
  Cloud,
  Cog,
  Database,
  Diamond,
  FileCode2,
  Flag,
  type LucideIcon,
  NotebookText,
  Play,
  Server,
  User,
} from "lucide-react";

export interface NodeVisual {
  icon: LucideIcon;
  /** Tailwind classes for the icon tile. */
  tile: string;
  label: string;
}

export const NODE_VISUALS: Record<NodeType, NodeVisual> = {
  start: { icon: Play, tile: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400", label: "Start" },
  end: { icon: Flag, tile: "bg-zinc-500/12 text-zinc-600 dark:text-zinc-300", label: "End" },
  process: { icon: Cog, tile: "bg-sky-500/12 text-sky-600 dark:text-sky-400", label: "Process" },
  decision: { icon: Diamond, tile: "bg-amber-500/14 text-amber-600 dark:text-amber-400", label: "Decision" },
  data: { icon: Box, tile: "bg-violet-500/12 text-violet-600 dark:text-violet-400", label: "Data" },
  actor: { icon: User, tile: "bg-pink-500/12 text-pink-600 dark:text-pink-400", label: "Actor" },
  service: { icon: Server, tile: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400", label: "Service" },
  storage: { icon: Database, tile: "bg-teal-500/12 text-teal-600 dark:text-teal-400", label: "Storage" },
  external: { icon: Cloud, tile: "bg-slate-500/12 text-slate-600 dark:text-slate-300", label: "External" },
  concept: { icon: Brain, tile: "bg-fuchsia-500/12 text-fuchsia-600 dark:text-fuchsia-400", label: "Concept" },
};

/** Visual for a node: its nodeType, or a guess from its payload. */
export function nodeVisual(node: DiagramNode): NodeVisual {
  if (node.nodeType) return NODE_VISUALS[node.nodeType];
  if (node.payload?.kind === "code") return { ...NODE_VISUALS.process, icon: FileCode2, label: "Code" };
  if (node.payload?.kind === "markdown") return { ...NODE_VISUALS.concept, icon: NotebookText, label: "Note" };
  return NODE_VISUALS.concept;
}

/** Short badge text: the code language, "notes", or the node type. */
export function nodeBadge(node: DiagramNode): string {
  if (node.payload?.kind === "code") return node.payload.language;
  if (node.payload?.kind === "markdown") return node.payload.formulas?.length ? "math" : "notes";
  return nodeVisual(node).label;
}

export interface EdgeVisual {
  /** CSS color (uses CSS variables so it follows the theme). */
  stroke: string;
  dash?: string;
  label: string;
}

export const EDGE_VISUALS: Record<DataFlowType, EdgeVisual> = {
  control: { stroke: "var(--edge-control)", label: "Control flow" },
  data: { stroke: "var(--edge-data)", label: "Data" },
  request: { stroke: "var(--edge-request)", label: "Request" },
  response: { stroke: "var(--edge-response)", dash: "6 4", label: "Response" },
  event: { stroke: "var(--edge-event)", dash: "2 4", label: "Event" },
  dependency: { stroke: "var(--edge-dependency)", dash: "4 4", label: "Depends on" },
  inheritance: { stroke: "var(--edge-inheritance)", label: "Inherits" },
  association: { stroke: "var(--edge-association)", dash: "1 5", label: "Related" },
};
