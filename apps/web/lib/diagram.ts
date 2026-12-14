import type { Diagram, DiagramLevel, DiagramStep } from "@flow-diagram/schema";

export interface Crumb {
  /** Node id that was drilled into; null for the root. */
  nodeId: string | null;
  title: string;
  level: DiagramLevel;
}

/**
 * Follow a drill-down path (node ids from the root) and return every level on
 * the way. Unknown ids stop the walk, so a stale path degrades to its longest
 * valid prefix instead of crashing.
 */
export function resolvePath(diagram: Diagram, path: readonly string[]): Crumb[] {
  const crumbs: Crumb[] = [{ nodeId: null, title: diagram.meta.title, level: diagram }];
  let level: DiagramLevel = diagram;
  for (const id of path) {
    const sub = level.nodes.find((n) => n.id === id)?.subDiagram;
    if (!sub) break;
    crumbs.push({ nodeId: id, title: sub.meta.title, level: sub });
    level = sub;
  }
  return crumbs;
}

/** Keys whose values differ from the previous step's snapshot. */
export function changedKeys(steps: readonly DiagramStep[], index: number): Set<string> {
  const current = steps[index]?.stateSnapshot;
  if (!current) return new Set();
  const previous = steps[index - 1]?.stateSnapshot ?? {};
  return new Set(
    Object.keys(current).filter((k) => JSON.stringify(current[k]) !== JSON.stringify(previous[k])),
  );
}

/** How long autoplay lingers on a step: reading time at ~230 wpm, 3.5–12 s. */
export function stepDurationMs(step: DiagramStep): number {
  const words = step.narration.trim().split(/\s+/).length;
  return Math.min(12_000, Math.max(3_500, 1_200 + words * 260));
}
