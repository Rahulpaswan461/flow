"use client";

import type { DataFlowType, DiagramLevel, DiagramStep } from "@flow-diagram/schema";
import {
  Background,
  BackgroundVariant,
  type ColorMode,
  MarkerType,
  Panel,
  ReactFlow,
  useReactFlow,
} from "@xyflow/react";
import { Loader2, Maximize2, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { type LevelLayout, layoutLevel } from "@/lib/layout";
import { EDGE_VISUALS } from "@/lib/visuals";
import { DiagramNodeCard, type DiagramFlowNode } from "./DiagramNodeCard";
import { type DiagramFlowEdge, FlowEdge } from "./FlowEdge";

const nodeTypes = { diagram: DiagramNodeCard };
const edgeTypes = { flow: FlowEdge };
const FRAME_PADDING = { top: 64, bottom: 104, left: 28, right: 28 };
const FOCUS_PADDING = { top: 96, bottom: 132, left: 72, right: 72 };

interface FlowCanvasProps {
  level: DiagramLevel;
  /** Changes whenever the visible level changes; triggers a re-layout. */
  levelKey: string;
  step: DiagramStep | null;
  selectedId: string | null;
  colorMode: ColorMode;
  /** Increments when the user asks to fit the view (F key). */
  fitRequest: number;
  onSelect: (id: string | null) => void;
  onDrillDown: (id: string) => void;
  /** Predict mode: nodes are clickable guesses. */
  picking?: boolean;
  /** Predict mode, after answering: correct node ids and the learner's pick. */
  reveal?: { right: string[]; picked?: string | undefined } | null;
  /** Extra chips under the legend (e.g. the sample input). */
  overlay?: React.ReactNode;
}

export function FlowCanvas({
  level,
  levelKey,
  step,
  selectedId,
  colorMode,
  fitRequest,
  onSelect,
  onDrillDown,
  picking = false,
  reveal = null,
  overlay,
}: FlowCanvasProps) {
  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const [layout, setLayout] = useState<{ key: string; value: LevelLayout } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Layout runs once per level. A stale result for a previous level is ignored.
  useEffect(() => {
    let cancelled = false;
    setError(null);
    layoutLevel(level)
      .then((value) => !cancelled && setLayout({ key: levelKey, value }))
      .catch((err: unknown) => !cancelled && setError(err instanceof Error ? err.message : String(err)));
    return () => {
      cancelled = true;
    };
  }, [level, levelKey]);

  const ready = layout?.key === levelKey ? layout.value : null;
  const activeNodes = useMemo(() => new Set(step?.activeNodeIds ?? []), [step]);
  const activeEdges = useMemo(() => new Set(step?.activeEdgeIds ?? []), [step]);

  const nodes = useMemo<DiagramFlowNode[]>(() => {
    if (!ready) return [];
    return level.nodes.map((node) => ({
      id: node.id,
      type: "diagram",
      position: ready.positions[node.id] ?? { x: 0, y: 0 },
      selected: node.id === selectedId,
      draggable: false,
      connectable: false,
      ariaLabel: node.label,
      data: {
        node,
        active: !picking && !reveal && activeNodes.has(node.id),
        dimmed: !picking && !reveal && step !== null && !activeNodes.has(node.id),
        pickable: picking,
        reveal: reveal?.right.includes(node.id) ? "right" : reveal?.picked === node.id ? "wrong" : undefined,
        onDrillDown,
      },
    }));
  }, [ready, level, selectedId, activeNodes, step, onDrillDown, picking, reveal]);

  const edges = useMemo<DiagramFlowEdge[]>(() => {
    if (!ready) return [];
    return level.edges.flatMap((edge) => {
      const route = ready.edges[edge.id];
      if (!route) return [];
      const active = activeEdges.has(edge.id);
      return [
        {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          type: "flow",
          selectable: false,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 16,
            height: 16,
            color: active ? "var(--edge-active)" : EDGE_VISUALS[edge.dataFlowType].stroke,
          },
          zIndex: active ? 1 : 0,
          data: {
            route,
            dataFlowType: edge.dataFlowType,
            label: edge.label,
            active,
            dimmed: step !== null && !active,
            flowing: step === null && edge.animated === true,
          },
        },
      ];
    });
  }, [ready, level, activeEdges, step]);

  // Camera: frame the whole level on entry, then follow the active nodes.
  const framedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || nodes.length === 0) return;
    const firstFrame = framedKey.current !== levelKey;
    framedKey.current = levelKey;
    // Predicting: show every node so the learner can choose. Revealed: frame the answer.
    const ids = picking ? [] : reveal ? [...reveal.right, ...(reveal.picked ? [reveal.picked] : [])] : (step?.activeNodeIds ?? []);
    const focus = ids.length > 0 ? ids.map((id) => ({ id })) : undefined;
    const id = requestAnimationFrame(() => {
      void fitView({
        ...(focus ? { nodes: focus } : {}),
        // v13 paddings are pixels; leave room for the legend and the playback bar.
        padding: focus ? FOCUS_PADDING : picking ? { ...FRAME_PADDING, bottom: 156 } : FRAME_PADDING,
        maxZoom: focus ? 1.15 : 1,
        duration: firstFrame ? 0 : 650,
        interpolate: "smooth",
      });
    });
    return () => cancelAnimationFrame(id);
    // `nodes` changes on every step; only camera-relevant inputs are listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, levelKey, step, fitView, picking, reveal]);

  // F key: frame the whole level, whatever step is active.
  useEffect(() => {
    if (fitRequest > 0) void fitView({ padding: FRAME_PADDING, duration: 400 });
  }, [fitRequest, fitView]);

  const usedFlowTypes = useMemo(
    () => [...new Set(level.edges.map((e) => e.dataFlowType))] as DataFlowType[],
    [level],
  );

  return (
    <div className="relative h-full w-full">
      <ReactFlow<DiagramFlowNode, DiagramFlowEdge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        forceColorMode={colorMode}
        onNodeClick={(_, node) => onSelect(node.id)}
        onNodeDoubleClick={(_, node) => {
          if (node.data.node.subDiagram) onDrillDown(node.id);
        }}
        onPaneClick={() => onSelect(null)}
        nodesDraggable={false}
        nodesConnectable={false}
        edgesFocusable={false}
        elementsSelectable
        minZoom={0.2}
        maxZoom={2}
        zoomOnDoubleClick={false}
        proOptions={{ hideAttribution: false }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="var(--canvas-dot)" />

        <Panel position="top-left" className="!m-3 flex max-w-[calc(100%-140px)] flex-col items-start gap-2">
          <Legend types={usedFlowTypes} />
          {overlay}
        </Panel>

        <Panel position="top-right" className="!m-3">
          <div className="flex overflow-hidden rounded-lg border border-zinc-200 bg-white/90 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
            <CanvasButton label="Zoom in" onClick={() => void zoomIn({ duration: 200 })}>
              <Plus className="size-3.5" />
            </CanvasButton>
            <CanvasButton label="Zoom out" onClick={() => void zoomOut({ duration: 200 })}>
              <Minus className="size-3.5" />
            </CanvasButton>
            <CanvasButton label="Fit to screen (F)" onClick={() => void fitView({ padding: FRAME_PADDING, duration: 400 })}>
              <Maximize2 className="size-3.5" />
            </CanvasButton>
          </div>
        </Panel>
      </ReactFlow>

      {!ready && !error && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="inline-flex items-center gap-2 text-xs text-zinc-500">
            <Loader2 className="size-3.5 animate-spin" /> Laying out…
          </span>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-red-600 dark:text-red-400">
          Couldn’t lay out this diagram: {error}
        </div>
      )}
    </div>
  );
}

function CanvasButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="grid size-8 place-items-center text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 [&+&]:border-l [&+&]:border-zinc-200 dark:[&+&]:border-zinc-800"
    >
      {children}
    </button>
  );
}

function Legend({ types }: { types: DataFlowType[] }) {
  if (types.length === 0) return null;
  return (
    <div className="hidden flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-zinc-200 bg-white/90 px-2.5 py-1.5 text-[10.5px] sm:flex text-zinc-500 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-400">
      {types.map((t) => {
        const v = EDGE_VISUALS[t];
        return (
          <span key={t} className="inline-flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden>
              <line x1="0" y1="3" x2="18" y2="3" stroke={v.stroke} strokeWidth="2" strokeDasharray={v.dash} />
            </svg>
            {v.label}
          </span>
        );
      })}
    </div>
  );
}
