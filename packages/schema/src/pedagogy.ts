import type { DiagramLevel } from "./diagram.js";
import { LIMITS, SCHEMA_VERSION } from "./limits.js";

/**
 * Visual pedagogy rules. One source of truth for the web app's generation
 * prompt, the MCP tool description and the quality lint below, so the three
 * can't drift apart.
 */
export const PEDAGOGY = {
  topNodes: { min: 4, max: 7 },
  subNodes: { min: 2, max: 7 },
  topSteps: { min: 4, max: 8 },
  subSteps: { min: 2, max: 8 },
  narrationSentences: 3,
  narrationChars: 420,
} as const;

/** The kind of material being explained. Picks the recipe below. */
export type InputKind = "algorithm" | "code" | "architecture" | "concept";

export const INPUT_KIND_LABEL: Record<InputKind, string> = {
  algorithm: "Algorithm",
  code: "Code",
  architecture: "System design",
  concept: "Concept",
};

/** Plain-text rulebook shared by every generator. */
export function pedagogyRules(): string {
  const p = PEDAGOGY;
  return `VISUAL PEDAGOGY RULES (follow strictly; think Scrimba and Brilliant.org, not a wall of boxes)

0. Decide the input type first and follow its recipe:
   A. Algorithm / DSA problem / code snippet:
      - Nodes are logical PHASES, data structures or state transitions ("Initialize pointers", "Expand window", "HashMap lookup", "Return result"), never line-by-line syntax.
      - Every node gets a {"kind":"code"} payload with the correct language, a clean snippet, lineNumbers and the exact highlightLines for that phase's responsibility.
      - Pick ONE small concrete sample input (e.g. nums = [2, 7, 11, 15], target = 9), put it in meta.sampleInput and trace its real values through every step.
      - diagramType "flowchart".
   B. System design / architecture / a repository:
      - Nodes are components (Client, API Gateway, Worker Queue, Redis Cache, Primary DB) or a repo's main modules.
      - diagramType "architecture" (or "sequence" when the story is messages over time).
      - Give 1-2 key nodes a subDiagram (e.g. the database drills into read replicas and sharding).
      - stateSnapshot holds system metrics or the request's data (e.g. {"cacheHit": false, "queueDepth": 12, "latencyMs": 38}).
   C. General concept / article:
      - Nodes are core mental models or sequential stages.
      - {"kind":"markdown"} payloads: crisp bullets, **bold** key terms and one real-world analogy.
      - diagramType "concept" (or "flowchart" for a process).
      - stateSnapshot tracks the quantities that change (e.g. {"energy": "stored as ATP", "co2": "fixed"}).

1. No spaghetti: ${p.topNodes.min}-${p.topNodes.max} high-signal top-level nodes (never more than ${LIMITS.maxNodesPerLevel}). Anything with real internal logic (a load balancer, a cache layer, a recursive helper) is ONE node whose breakdown lives in its subDiagram (${p.subNodes.min}-${p.subNodes.max} nodes, its own ids).
2. Flow reads top-to-bottom or left-to-right. EVERY edge has a short, action-oriented label ("1. Hash key", "Cache miss (404)", "left < right").
3. Steps: ${p.topSteps.min}-${p.topSteps.max} steps per level that tell one story from start to finish.
   - activeNodeIds / activeEdgeIds list ONLY what is executing or moving data at that exact moment, not everything.
   - narration: 2-3 sentences, direct and encouraging, peer to peer. Say WHY this happens, not just what.
   - stateSnapshot on EVERY step: a flat key-value object of real values, with the same keys in every step so changes stand out.
   - checkpoint (optional): on 2-3 steps where a guess teaches something, add a "predict what happens next" question with 2-4 options, answerIndex and a one-line explanation. It is asked before the step plays, so it must not give the answer away.
4. Referential integrity: every edge source/target is a node id on the same level; every activeNodeIds/activeEdgeIds entry is an id on the same level. Ids are short kebab-case, unique per level.
5. Output strictly valid JSON for the schema with schemaVersion "${SCHEMA_VERSION}". No Markdown fences, no prose.`;
}

/* -------------------------------------------------------------------------- */
/*  Input-type detection (heuristic, for UI hints and prompt nudges)          */
/* -------------------------------------------------------------------------- */

const ALGO_HINTS =
  /\b(nums|arr|target|left|right|mid|lo|hi|dp|memo|visited|queue|stack|heap|pivot|two ?sum|binary search|sliding window|two pointers?|leetcode|bfs|dfs|dijkstra|backtrack|subarray|substring|O\(n)/i;
const ARCH_HINTS =
  /\b(system design|design (a|an)\b|architecture|load balancer|api gateway|microservices?|cache|redis|kafka|queue|database|sharding|replica|cdn|scal(e|ing|able)|throughput|latency|rate limit|url shortener|kubernetes|pub\/?sub)\b/i;
const CODE_HINTS = /(=>|[{};]\s*$|^\s*(def|function|class|const|let|var|import|from|public|private|func|fn|#include)\b)/m;

/** Best guess at what kind of material this is. Cheap and offline. */
export function detectInputKind(material: string, source?: "code" | "topic" | "github"): InputKind {
  const text = material.slice(0, 20_000);
  if (source === "github") return "architecture";
  const looksLikeCode = source === "code" || CODE_HINTS.test(text);
  if (looksLikeCode) {
    const algoHits = (text.match(new RegExp(ALGO_HINTS.source, "gi")) ?? []).length;
    const short = text.split("\n").length <= 80;
    return short && algoHits >= 2 ? "algorithm" : "code";
  }
  if (ALGO_HINTS.test(text) && /\b(problem|given|return|array|string|algorithm|find)\b/i.test(text)) return "algorithm";
  if (ARCH_HINTS.test(text)) return "architecture";
  return "concept";
}

/* -------------------------------------------------------------------------- */
/*  Quality lint                                                              */
/* -------------------------------------------------------------------------- */

export type QualityRule =
  | "node-count"
  | "step-count"
  | "edge-label"
  | "state-snapshot"
  | "snapshot-keys"
  | "highlight-lines"
  | "sub-diagram"
  | "sample-input"
  | "narration-length"
  | "focus";

export interface QualityNote {
  rule: QualityRule;
  path: string;
  message: string;
}

const sentences = (s: string) => s.split(/(?<=[.!?])\s+(?=[A-Z0-9"'`(])/).filter((x) => x.trim()).length;

/**
 * Checks the pedagogy rules the schema doesn't hard-enforce (so old or
 * hand-written diagrams keep working). Returns notes, never throws. An empty
 * array means the diagram follows every rule.
 */
export function lintDiagram(diagram: DiagramLevel): QualityNote[] {
  const notes: QualityNote[] = [];
  const add = (rule: QualityRule, path: string, message: string) => notes.push({ rule, path: path || "(root)", message });

  const walk = (level: DiagramLevel, where: string, depth: number) => {
    const at = (p: string) => (where ? `${where}.${p}` : p);
    const top = depth === 1;
    const n = top ? PEDAGOGY.topNodes : PEDAGOGY.subNodes;
    const s = top ? PEDAGOGY.topSteps : PEDAGOGY.subSteps;

    if (level.nodes.length < n.min || level.nodes.length > n.max) {
      add("node-count", at("nodes"), `Has ${level.nodes.length} nodes; aim for ${n.min}-${n.max}${level.nodes.length > n.max ? " and move detail into a subDiagram" : ""}.`);
    }
    if (level.steps.length < s.min || level.steps.length > s.max) {
      add("step-count", at("steps"), `Has ${level.steps.length} steps; aim for ${s.min}-${s.max}.`);
    }
    level.edges.forEach((e, i) => {
      if (!e.label) add("edge-label", at(`edges.${i}`), `Edge '${e.id}' has no label; add a short action label like "1. Hash key".`);
    });

    // Stable keys matter for traces (algorithms, code); architecture steps often carry different data.
    let prevKeys: Set<string> | undefined;
    const dropped = new Set<string>();
    level.steps.forEach((step, i) => {
      const w = at(`steps.${i}`);
      if (!step.stateSnapshot || Object.keys(step.stateSnapshot).length === 0) {
        add("state-snapshot", w, `Step ${step.stepNumber} has no stateSnapshot; show the real values at this moment.`);
      } else {
        const keys = new Set(Object.keys(step.stateSnapshot));
        if (prevKeys) for (const k of prevKeys) if (!keys.has(k)) dropped.add(k);
        prevKeys = keys;
      }
      if (sentences(step.narration) > PEDAGOGY.narrationSentences || step.narration.length > PEDAGOGY.narrationChars) {
        add("narration-length", `${w}.narration`, `Step ${step.stepNumber} narration is long; keep it to 2-3 sentences.`);
      }
      if (step.activeNodeIds.length === 0 && step.activeEdgeIds.length === 0) {
        add("focus", w, `Step ${step.stepNumber} highlights nothing; list the node(s) involved.`);
      } else if (level.nodes.length >= 5 && step.activeNodeIds.length === level.nodes.length) {
        add("focus", `${w}.activeNodeIds`, `Step ${step.stepNumber} highlights every node; highlight only what is active right now.`);
      }
    });

    if (dropped.size > 0 && level.meta.diagramType === "flowchart") {
      add("snapshot-keys", at("steps"), `stateSnapshot keys ${[...dropped].map((k) => `'${k}'`).join(", ")} disappear between steps; keep the same keys every step so learners can track them.`);
    }

    level.nodes.forEach((node, i) => {
      if (node.payload?.kind === "code" && !node.payload.highlightLines?.length) {
        add("highlight-lines", at(`nodes.${i}.payload`), `Code node '${node.id}' has no highlightLines; mark the lines this node is responsible for.`);
      }
      if (node.subDiagram) walk(node.subDiagram, at(`nodes.${i}.subDiagram`), depth + 1);
    });
  };

  walk(diagram, "", 1);

  const { diagramType, sampleInput } = diagram.meta;
  if ((diagramType === "architecture" || diagramType === "sequence") && !diagram.nodes.some((n) => n.subDiagram)) {
    add("sub-diagram", "nodes", "Architecture diagrams should drill into 1-2 key nodes with a subDiagram.");
  }
  const codeNodes = diagram.nodes.filter((n) => n.payload?.kind === "code").length;
  if (diagramType === "flowchart" && codeNodes >= 2 && !sampleInput) {
    add("sample-input", "meta.sampleInput", "Code walkthroughs should trace a small concrete input; set meta.sampleInput and use its values in stateSnapshot.");
  }
  return notes;
}

/** Notes worded as instructions for an LLM fix-up turn. */
export function formatQualityNotes(notes: QualityNote[], limit = 20): string {
  return notes
    .slice(0, limit)
    .map((n) => `- ${n.path}: ${n.message}`)
    .join("\n");
}
