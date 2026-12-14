import { type DiagramLevel, parseDiagram, sanitizeLevelRefs } from "@flow-diagram/schema";
import { describe, expect, it } from "vitest";
import { jwtAuthDiagram } from "../data/jwt-auth";
import { TEMPLATES } from "../data/templates";
import { resolvePath } from "../lib/diagram";
import { layoutLevel, NODE_HEIGHT, NODE_WIDTH } from "../lib/layout";
import { buildShareUrl, decodeShareHash, encodeShareHash } from "../lib/share";

const allLevels = (level: DiagramLevel): DiagramLevel[] => [
  level,
  ...level.nodes.flatMap((n) => (n.subDiagram ? allLevels(n.subDiagram) : [])),
];

describe("templates", () => {
  it.each(TEMPLATES.map((t) => [t.label, t.diagram] as const))("%s passes the strict schema", (_, diagram) => {
    const r = parseDiagram(diagram);
    expect(r.success ? "ok" : r.message).toBe("ok");
  });
});

describe("render-time safety", () => {
  it("drops dangling edges and step ids even if validation was skipped", () => {
    const level = structuredClone(jwtAuthDiagram);
    level.edges.push({ id: "bad", source: "client", target: "ghost", dataFlowType: "data" });
    level.steps[0]!.activeNodeIds.push("ghost");
    level.steps[0]!.activeEdgeIds.push("bad");
    const safe = sanitizeLevelRefs(level);
    expect(safe.edges.find((e) => e.id === "bad")).toBeUndefined();
    expect(safe.steps[0]!.activeNodeIds).not.toContain("ghost");
    expect(safe.steps[0]!.activeEdgeIds).not.toContain("bad");
  });

  it("opens share links with broken references after repairing them", () => {
    const broken = structuredClone(jwtAuthDiagram);
    broken.edges[0]!.target = "ghost";
    const result = decodeShareHash(encodeShareHash({ diagram: broken, path: [], step: -1 }));
    expect(result).toMatchObject({ ok: true });
    expect(result?.ok && result.fixes.join("\n")).toMatch(/target "ghost" is not a node/);
  });
});

describe("share links", () => {
  it("round-trip diagram, path and step", () => {
    const hash = encodeShareHash({ diagram: jwtAuthDiagram, path: ["api"], step: 2 });
    const result = decodeShareHash(hash);
    expect(result).toEqual({ ok: true, state: { diagram: jwtAuthDiagram, path: ["api"], step: 2 }, fixes: [] });
  });

  it("reject tampered or invalid payloads", () => {
    expect(decodeShareHash("#d=garbage!!")).toMatchObject({ ok: false });
    const bad = encodeShareHash({ diagram: { ...jwtAuthDiagram, nodes: [] }, path: [], step: -1 });
    expect(decodeShareHash(bad)).toMatchObject({ ok: false });
    expect(decodeShareHash("#other")).toBeNull();
  });

  it("accept MCP-style /v#data= links and the older #d= form", () => {
    const url = buildShareUrl({ diagram: jwtAuthDiagram, path: [], step: -1 }, "http://localhost:3000");
    expect(url).toMatch(/^http:\/\/localhost:3000\/v#data=/);
    expect(decodeShareHash(new URL(url).hash)).toMatchObject({ ok: true });
    expect(decodeShareHash(new URL(url).hash.replace("#data=", "#d="))).toMatchObject({ ok: true });
  });

  it("degrade stale paths to the longest valid prefix", () => {
    expect(resolvePath(jwtAuthDiagram, ["token-service", "sign", "nope"]).map((c) => c.nodeId)).toEqual([
      null,
      "token-service",
      "sign",
    ]);
  });
});

describe("ELK layout", () => {
  it.each(TEMPLATES.flatMap((t) => allLevels(t.diagram)).map((l) => [l.meta.title, l] as const))("%s has no overlapping nodes", async (_, level) => {
    const { positions, edges } = await layoutLevel(level);
    const boxes = Object.values(positions);
    expect(boxes).toHaveLength(level.nodes.length);
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        const overlap = a.x < b.x + NODE_WIDTH && b.x < a.x + NODE_WIDTH && a.y < b.y + NODE_HEIGHT && b.y < a.y + NODE_HEIGHT;
        expect(overlap).toBe(false);
      }
    expect(Object.keys(edges).sort()).toEqual(level.edges.map((e) => e.id).sort());
  });

  it("is deterministic", async () => {
    expect(await layoutLevel(jwtAuthDiagram)).toEqual(await layoutLevel(jwtAuthDiagram));
  });
});
