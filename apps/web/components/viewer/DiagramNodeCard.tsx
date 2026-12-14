"use client";

import type { DiagramNode } from "@flow-diagram/schema";
import { Handle, type Node, type NodeProps, Position } from "@xyflow/react";
import clsx from "clsx";
import { ChevronRight, Layers } from "lucide-react";
import { memo } from "react";
import { NODE_HEIGHT, NODE_WIDTH } from "@/lib/layout";
import { nodeBadge, nodeVisual } from "@/lib/visuals";
import { InlineText } from "./InlineText";

export type DiagramNodeData = {
  node: DiagramNode;
  active: boolean;
  dimmed: boolean;
  /** Predict mode: the learner is choosing which node comes next. */
  pickable?: boolean;
  /** Predict mode, after answering: this node was the answer, or a wrong pick. */
  reveal?: "right" | "wrong" | undefined;
  onDrillDown: (id: string) => void;
};
export type DiagramFlowNode = Node<DiagramNodeData, "diagram">;

/** Handles are required by React Flow but edges are routed by ELK, so they stay invisible. */
const hiddenHandle = "!h-1 !w-1 !min-w-0 !border-0 !bg-transparent !opacity-0";

function DiagramNodeCardImpl({ data, selected }: NodeProps<DiagramFlowNode>) {
  const { node, active, dimmed, pickable, reveal, onDrillDown } = data;
  const visual = nodeVisual(node);
  const Icon = visual.icon;
  const file = node.payload?.kind === "code" ? node.payload.file : undefined;

  return (
    <div
      style={{ width: NODE_WIDTH, height: NODE_HEIGHT }}
      className={clsx(
        "group relative flex flex-col rounded-xl border bg-white px-3.5 py-3 text-left transition-[box-shadow,border-color,opacity,transform] duration-300 ease-snappy dark:bg-zinc-900",
        dimmed && "opacity-40",
        active
          ? "border-indigo-500 shadow-[0_0_0_3px_rgb(68_76_231_/_0.15),0_10px_24px_-12px_rgb(68_76_231_/_0.45)] dark:border-indigo-400"
          : "border-zinc-200 shadow-[0_1px_2px_rgb(16_24_40_/_0.05)] hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700",
        selected && !pickable && "ring-2 ring-indigo-500 ring-offset-2 ring-offset-[var(--canvas-bg)]",
        pickable && "pick-pulse cursor-pointer hover:-translate-y-0.5 hover:border-violet-400 hover:shadow-[0_0_0_4px_rgb(139_92_246_/_0.18)]",
        reveal === "right" && "!border-emerald-400 !opacity-100 shadow-[0_0_0_5px_rgb(16_185_129_/_0.22)]",
        reveal === "wrong" && "!border-amber-400 !opacity-100 shadow-[0_0_0_5px_rgb(245_158_11_/_0.2)]",
      )}
    >
      {reveal && (
        <span
          className={clsx(
            "node-badge-in absolute -top-2.5 -right-2.5 z-10 grid size-6 place-items-center rounded-full text-[12px] font-semibold text-white shadow",
            reveal === "right" ? "bg-emerald-500" : "bg-amber-500",
          )}
          aria-label={reveal === "right" ? "Correct answer" : "Your guess"}
        >
          {reveal === "right" ? "✓" : "?"}
        </span>
      )}
      <Handle type="target" position={Position.Left} className={hiddenHandle} isConnectable={false} />
      <div className="flex items-start gap-2.5">
        <span className={clsx("grid size-8 shrink-0 place-items-center rounded-lg", visual.tile)}>
          <Icon className="size-4" strokeWidth={2} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[13.5px] leading-5 font-semibold tracking-[-0.01em]">{node.label}</h3>
          </div>
          <span className="mt-0.5 inline-flex max-w-full items-center rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-px font-mono text-[10px] leading-4 text-zinc-500 dark:border-zinc-700/70 dark:bg-zinc-800/60 dark:text-zinc-400">
            <span className="truncate">{file ? `${file.split("/").pop()}` : nodeBadge(node)}</span>
          </span>
        </div>
      </div>
      {node.description && (
        <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-[1.4] text-zinc-600 dark:text-zinc-400">
          <InlineText text={node.description} />
        </p>
      )}
      {node.subDiagram && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDrillDown(node.id);
          }}
          className="nodrag absolute -bottom-3 right-3 inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[10.5px] font-medium text-zinc-600 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300"
          aria-label={`Drill down into ${node.label}`}
        >
          <Layers className="size-3" aria-hidden />
          Drill down
          <ChevronRight className="size-3" aria-hidden />
        </button>
      )}
      <Handle type="source" position={Position.Right} className={hiddenHandle} isConnectable={false} />
    </div>
  );
}

export const DiagramNodeCard = memo(DiagramNodeCardImpl);
