import { describe, expect, it } from "vitest";
import { type Diagram, diagramJsonSchema, LIMITS, parseDiagram } from "../src/index.js";

const valid: Diagram = {
  schemaVersion: "1.0",
  meta: {
    title: "How useState triggers a re-render",
    summary: "A click calls setCount, React queues an update, re-runs the component and commits the new DOM.",
    domainTag: "react",
    diagramType: "flowchart",
  },
  nodes: [
    { id: "click", label: "User clicks", nodeType: "start" },
    {
      id: "handler",
      label: "onClick handler",
      nodeType: "process",
      payload: {
        kind: "code",
        language: "tsx",
        file: "src/Counter.tsx",
        lineNumbers: { start: 4, end: 6 },
        highlightLines: [5],
        snippet: "const onClick = () => {\n  setCount((c) => c + 1);\n};",
      },
    },
    {
      id: "render",
      label: "Re-render",
      nodeType: "process",
      subDiagram: {
        meta: { title: "Render phase", summary: "Reconcile, then commit.", domainTag: "react", diagramType: "sequence" },
        nodes: [
          { id: "reconcile", label: "Reconcile" },
          { id: "commit", label: "Commit", payload: { kind: "markdown", notes: "Cost is $O(n)$ in changed fibers." } },
        ],
        edges: [{ id: "e1", source: "reconcile", target: "commit", dataFlowType: "control" }],
        steps: [],
      },
    },
  ],
  edges: [
    { id: "click-handler", source: "click", target: "handler", dataFlowType: "event", animated: true },
    { id: "handler-render", source: "handler", target: "render", dataFlowType: "control", label: "schedules" },
  ],
  steps: [
    { stepNumber: 1, activeNodeIds: ["click"], activeEdgeIds: [], narration: "The user clicks.", stateSnapshot: { count: 0 } },
    {
      stepNumber: 2,
      activeNodeIds: ["handler", "render"],
      activeEdgeIds: ["click-handler", "handler-render"],
      narration: "setCount queues an update and React re-renders.",
      stateSnapshot: { count: 1 },
    },
  ],
};

const clone = (): Diagram => structuredClone(valid);
const paths = (input: unknown) => {
  const r = parseDiagram(input);
  return r.success ? [] : r.issues.map((i) => i.path);
};

describe("DiagramSchema", () => {
  it("accepts a valid nested diagram", () => {
    expect(parseDiagram(valid)).toEqual({ success: true, data: valid });
  });

  it(`caps a level at ${LIMITS.maxNodesPerLevel} nodes`, () => {
    const d = clone();
    d.nodes = Array.from({ length: 9 }, (_, i) => ({ id: `n${i}`, label: `Node ${i}` }));
    d.edges = [];
    d.steps = [];
    expect(paths(d)).toContain("nodes");
  });

  it("rejects edges to unknown nodes, also inside subDiagrams", () => {
    const d = clone();
    d.edges[0]!.target = "ghost";
    d.nodes[2]!.subDiagram!.edges[0]!.source = "nope";
    expect(paths(d).sort()).toEqual(["edges.0.target", "nodes.2.subDiagram.edges.0.source"]);
  });

  it("rejects step references to unknown nodes and edges", () => {
    const d = clone();
    d.steps[1]!.activeNodeIds.push("ghost");
    d.steps[1]!.activeEdgeIds.push("ghost-edge");
    expect(paths(d)).toEqual(["steps.1.activeNodeIds.2", "steps.1.activeEdgeIds.2"]);
  });

  it("requires steps numbered 1..n", () => {
    const d = clone();
    d.steps[1]!.stepNumber = 3;
    expect(paths(d)).toEqual(["steps.1.stepNumber"]);
  });

  it("rejects duplicate ids", () => {
    const d = clone();
    d.nodes[1]!.id = "click";
    expect(paths(d)).toContain("nodes.1.id");
  });

  it("rejects unknown keys and bad payloads", () => {
    expect(paths({ ...clone(), extra: true })).toEqual(["(root)"]);
    const d = clone();
    d.nodes[1]!.payload = { kind: "code", language: "ts", snippet: "x", lineNumbers: { start: 5, end: 2 } };
    expect(paths(d)).toEqual(["nodes.1.payload.lineNumbers.end"]);
  });

  it(`caps subDiagram depth at ${LIMITS.maxDepth}`, () => {
    const d = clone();
    let level = d.nodes[2]!.subDiagram!;
    for (let i = 0; i < LIMITS.maxDepth; i++) {
      const child = structuredClone(level);
      level.nodes[0]!.subDiagram = child;
      level = child;
    }
    expect(paths(d)).toEqual(["nodes"]);
  });

  it("exports a JSON Schema", () => {
    const schema = diagramJsonSchema() as {
      properties: { nodes: { $ref?: string; maxItems?: number } };
      $defs?: Record<string, { maxItems?: number }>;
    };
    const ref = schema.properties.nodes.$ref?.split("/").pop();
    const nodes = ref ? schema.$defs?.[ref] : schema.properties.nodes;
    expect(nodes?.maxItems).toBe(LIMITS.maxNodesPerLevel);
  });
});

describe("share codec", () => {
  it("round-trips through a viewer URL", async () => {
    const { buildShareUrl, decodeShareHash } = await import("../src/share.js");
    const url = buildShareUrl({ diagram: valid, path: ["render"], step: 0 }, "http://localhost:3000");
    expect(url.startsWith("http://localhost:3000/v#data=")).toBe(true);
    expect(buildShareUrl({ diagram: valid, path: [], step: -1 }, "https://x.dev/v/").startsWith("https://x.dev/v#data=")).toBe(true);
    expect(decodeShareHash(new URL(url).hash)).toEqual({ ok: true, state: { diagram: valid, path: ["render"], step: 0 }, fixes: [] });
  });
});

describe("repairDiagram", () => {
  it("leaves valid diagrams untouched", async () => {
    const { repairDiagram } = await import("../src/repair.js");
    expect(repairDiagram(valid)).toEqual({ success: true, data: valid, fixes: [] });
  });

  it("fixes typical LLM slips", async () => {
    const { repairDiagram } = await import("../src/repair.js");
    const d = clone() as unknown as Record<string, any>;
    delete d.schemaVersion;
    d.meta.domainTag = "React JS";
    d.meta.author = "gpt";
    d.edges.push({ source: "click", target: "ghost", dataFlowType: "control" }); // dangling
    d.edges.push({ source: "click", target: "render", dataFlowType: "control" }); // missing id
    d.edges.push({ id: "click-handler", source: "handler", target: "render", dataFlowType: "data" }); // duplicate id
    d.steps = [
      { ...d.steps[1], stepNumber: 2, activeNodeIds: ["handler", "nope", "handler"] },
      { ...d.steps[0], stepNumber: 1 },
    ];
    d.nodes[2].subDiagram.edges[0].target = "missing";
    d.nodes[1].payload.lineNumbers = { start: 6, end: 4 };
    d.nodes[1].payload.highlightLines = [5, 99];

    const r = repairDiagram(d);
    expect(r.success ? "ok" : r.issues).toBe("ok");
    if (!r.success) return;
    expect(r.data.schemaVersion).toBe("1.1");
    expect(r.data.meta.domainTag).toBe("react-js");
    expect(r.data.edges.map((e) => e.id)).toEqual(["click-handler", "handler-render", "click-to-render", "click-handler-2"]);
    expect(r.data.steps.map((s) => [s.stepNumber, s.activeNodeIds])).toEqual([[1, ["click"]], [2, ["handler"]]]);
    expect(r.data.nodes[2]!.subDiagram!.edges).toEqual([]);
    expect(r.data.nodes[1]!.payload).toMatchObject({ lineNumbers: { start: 4, end: 6 }, highlightLines: [5] });
    expect(r.fixes.length).toBeGreaterThanOrEqual(9);
    expect(r.fixes.join("\n")).toMatch(/target "ghost" is not a node/);
  });

  it("trusts array order when step numbers are not a clean 1..n", async () => {
    const { repairDiagram } = await import("../src/repair.js");
    const d = clone();
    d.steps[0]!.stepNumber = 9;
    const r = repairDiagram(d);
    expect(r.success && r.data.steps.map((s) => s.narration)).toEqual(valid.steps.map((s) => s.narration));
  });

  it("still refuses what it can't fix safely", async () => {
    const { repairDiagram } = await import("../src/repair.js");
    const d = clone();
    d.nodes = Array.from({ length: 9 }, (_, i) => ({ id: `n${i}`, label: `N${i}` }));
    const r = repairDiagram(d);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.issues.map((i) => i.path)).toContain("nodes");
    expect(repairDiagram("nope").success).toBe(false);
  });
});
