import { describe, expect, it } from "vitest";
import { type Diagram, detectInputKind, lintDiagram, parseDiagram, pedagogyRules, repairDiagram } from "../src/index.js";

const step = (n: number, extra: object = {}) => ({
  stepNumber: n,
  activeNodeIds: ["a"],
  activeEdgeIds: [],
  narration: "Something happens. It matters because the next part needs it.",
  stateSnapshot: { i: n },
  ...extra,
});

const good: Diagram = {
  schemaVersion: "1.1",
  meta: { title: "Loop", summary: "A loop.", domainTag: "algorithms", diagramType: "flowchart", sampleInput: "nums = [1, 2]" },
  nodes: ["a", "b", "c", "d"].map((id) => ({ id, label: id.toUpperCase() })),
  edges: [
    { id: "ab", source: "a", target: "b", label: "1. go", dataFlowType: "control" },
    { id: "bc", source: "b", target: "c", label: "2. go", dataFlowType: "control" },
    { id: "cd", source: "c", target: "d", label: "3. go", dataFlowType: "control" },
  ],
  steps: [1, 2, 3, 4].map((n) => step(n)),
};

describe("pedagogy lint", () => {
  it("passes a diagram that follows every rule", () => {
    expect(lintDiagram(good)).toEqual([]);
  });

  it("flags node and step counts, missing labels, snapshots and highlight lines", () => {
    const d = structuredClone(good);
    d.nodes = d.nodes.slice(0, 3);
    d.edges = [{ id: "ab", source: "a", target: "b", dataFlowType: "control" }];
    d.steps = [step(1), step(2, { stateSnapshot: undefined })];
    d.nodes[0]!.payload = { kind: "code", language: "python", snippet: "x = 1" };
    const rules = lintDiagram(d).map((n) => n.rule);
    expect(rules).toEqual(expect.arrayContaining(["node-count", "step-count", "edge-label", "state-snapshot", "highlight-lines"]));
  });

  it("asks architecture diagrams for a drill-down", () => {
    const d = structuredClone(good);
    d.meta.diagramType = "architecture";
    expect(lintDiagram(d).map((n) => n.rule)).toContain("sub-diagram");
  });

  it("flags steps that highlight everything", () => {
    const d = structuredClone(good);
    d.nodes.push({ id: "e", label: "E" });
    d.steps[1]!.activeNodeIds = ["a", "b", "c", "d", "e"];
    expect(lintDiagram(d).map((n) => n.rule)).toContain("focus");
  });

  it("shares one rulebook with the generators", () => {
    const rules = pedagogyRules();
    expect(rules).toMatch(/4-7 high-signal top-level nodes/);
    expect(rules).toMatch(/4-8 steps/);
    expect(rules).toMatch(/"kind":"code"/);
  });
});

describe("input kind detection", () => {
  it.each([
    ["def two_sum(nums, target):\n    left, right = 0, len(nums) - 1\n    while left < right:\n        pass", "code", "algorithm"],
    ["export function App() {\n  const [x, setX] = useState(0);\n  return <div />;\n}", "code", "code"],
    ["Design a URL shortener that scales to 10k rps", "topic", "architecture"],
    ["How does photosynthesis work?", "topic", "concept"],
    ["Given an array nums, find the longest subarray with sum k", "topic", "algorithm"],
  ] as const)("%#: %s", (text, source, kind) => {
    expect(detectInputKind(text, source)).toBe(kind);
  });
});

describe("schema 1.1", () => {
  it("still accepts 1.0 documents", () => {
    expect(parseDiagram({ ...good, schemaVersion: "1.0", meta: { ...good.meta, sampleInput: undefined } }).success).toBe(true);
  });

  it("validates checkpoints", () => {
    const d = structuredClone(good);
    d.steps[1]!.checkpoint = { question: "What next?", options: ["A", "B"], answerIndex: 2 };
    const r = parseDiagram(d);
    expect(r.success).toBe(false);
  });

  it("repair drops a broken checkpoint instead of failing", () => {
    const d = structuredClone(good) as unknown as { steps: { checkpoint?: unknown }[] };
    d.steps[1]!.checkpoint = { question: "What next?", options: ["only one"], answerIndex: 0 };
    const r = repairDiagram(d);
    expect(r.success).toBe(true);
    expect(r.fixes.join("\n")).toMatch(/invalid quiz question/);
  });
});
