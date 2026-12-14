"use client";

import type { DataFlowType } from "@flow-diagram/schema";
import { BaseEdge, type Edge, EdgeLabelRenderer, type EdgeProps } from "@xyflow/react";
import clsx from "clsx";
import { memo } from "react";
import { type LaidOutEdge, polylineMidpoint, roundedPath } from "@/lib/layout";
import { EDGE_VISUALS } from "@/lib/visuals";

export type FlowEdgeData = {
  route: LaidOutEdge;
  dataFlowType: DataFlowType;
  label?: string | undefined;
  active: boolean;
  dimmed: boolean;
  /** Schema-level `animated`, shown when no step is playing. */
  flowing: boolean;
};
export type DiagramFlowEdge = Edge<FlowEdgeData, "flow">;

function FlowEdgeImpl({ id, data, markerEnd }: EdgeProps<DiagramFlowEdge>) {
  if (!data) return null;
  const { route, dataFlowType, label, active, dimmed, flowing } = data;
  const visual = EDGE_VISUALS[dataFlowType];
  const path = roundedPath(route.points);
  const labelBox = route.label ?? (() => {
    const mid = polylineMidpoint(route.points);
    return { x: mid.x, y: mid.y, width: 0, height: 0 };
  })();
  const centred = !route.label;

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        {...(markerEnd ? { markerEnd } : {})}
        className={clsx(!active && flowing && "edge-flow")}
        style={{
          stroke: active ? "var(--edge-active)" : visual.stroke,
          strokeWidth: active ? 2.5 : 1.5,
          strokeDasharray: active || flowing ? undefined : visual.dash,
          strokeLinecap: "round",
          opacity: dimmed ? 0.22 : 1,
        }}
      />
      {active && (
        // A dot travelling along the edge: shows direction and "data moving now".
        <circle r={4} className="edge-dot" fill="white" stroke="var(--edge-active)" strokeWidth={2.5}>
          <animateMotion dur="1.4s" repeatCount="indefinite" path={path} rotate="auto" />
        </circle>
      )}
      {label && (
        <EdgeLabelRenderer>
          <div
            className={clsx(
              "nodrag nopan pointer-events-none absolute flex items-center justify-center rounded-md border px-1.5 text-[11.5px] leading-[20px] font-semibold whitespace-nowrap transition-opacity duration-300",
              active
                ? "border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-400 dark:text-zinc-950"
                : "border-zinc-200 bg-white/95 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-400",
              dimmed && "opacity-30",
            )}
            style={{
              transform: centred
                ? `translate(-50%, -50%) translate(${labelBox.x}px, ${labelBox.y}px)`
                : `translate(${labelBox.x}px, ${labelBox.y}px)`,
              minWidth: centred ? undefined : labelBox.width,
              height: 22,
            }}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const FlowEdge = memo(FlowEdgeImpl);
