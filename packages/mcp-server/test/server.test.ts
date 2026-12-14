import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { decodeShareHash } from "@flow-diagram/schema/share";
import { describe, expect, it } from "vitest";
import { jwtAuthDiagram } from "../../../apps/web/data/jwt-auth.js";
import { twoSumDiagram } from "../../../apps/web/data/two-sum.js";
import { candidatePaths, detectClient } from "../src/clients.js";
import { loadConfig } from "../src/config.js";
import { buildServerEntry, installEntry, removeEntry } from "../src/init.js";
import { createServer } from "../src/server.js";

type TextContent = { type: "text"; text: string };
const asArgs = (d: unknown) => d as Record<string, unknown>;

async function connect(baseUrl = "http://localhost:3000") {
  const server = createServer(loadConfig({ EXPLAINER_BASE_URL: baseUrl }));
  const client = new Client({ name: "test", version: "0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}

describe("create_visual_explanation", () => {
  it("advertises the full diagram schema with LLM guidance", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).toEqual(["create_visual_explanation"]);
    const tool = tools[0]!;
    expect(tool.description).toMatch(/4-7 high-signal top-level nodes/);
    expect(tool.description).toMatch(/"kind":"code"/);
    const schema = JSON.stringify(tool.inputSchema);
    for (const key of ["schemaVersion", "meta", "nodes", "edges", "steps", "subDiagram", "stateSnapshot", "lineNumbers", "sampleInput", "checkpoint"]) {
      expect(schema).toContain(`"${key}"`);
    }
    expect(tool.annotations?.readOnlyHint).toBe(true);
  });

  it("returns a working viewer link and a summary", async () => {
    const client = await connect();
    const res = await client.callTool({ name: "create_visual_explanation", arguments: asArgs(jwtAuthDiagram) });
    expect(res.isError).toBeFalsy();
    const text = (res.content as TextContent[])[0]!.text;
    expect(text).toMatch(/7 top-level nodes, 28 in total across 3 levels, 10 walkthrough steps/);
    const { url } = res.structuredContent as { url: string };
    expect(url).toMatch(/^http:\/\/localhost:3000\/v#data=/);
    expect(text).toContain(url);
    expect(decodeShareHash(new URL(url).hash)).toEqual({ ok: true, state: { diagram: jwtAuthDiagram, path: [], step: -1 }, fixes: [] });
  });

  it("lists pedagogy quality notes but still renders", async () => {
    const client = await connect();
    const res = await client.callTool({ name: "create_visual_explanation", arguments: asArgs(jwtAuthDiagram) });
    expect(res.isError).toBeFalsy();
    const { quality } = res.structuredContent as { quality: { rule: string }[] };
    expect(quality.map((q) => q.rule)).toContain("step-count");
    expect((res.content as TextContent[])[0]!.text).toMatch(/Quality notes \(\d+\)/);

    const clean = await client.callTool({ name: "create_visual_explanation", arguments: asArgs(twoSumDiagram) });
    expect((clean.structuredContent as { quality: unknown[] }).quality).toEqual([]);
    expect((clean.content as TextContent[])[0]!.text).not.toMatch(/Quality notes/);
  });

  it("uses EXPLAINER_BASE_URL for hosted viewers", async () => {
    const client = await connect("https://explain.example.com/");
    const res = await client.callTool({ name: "create_visual_explanation", arguments: asArgs(jwtAuthDiagram) });
    expect((res.structuredContent as { url: string }).url).toMatch(/^https:\/\/explain\.example\.com\/v#data=/);
    expect((res.content as TextContent[])[0]!.text).not.toMatch(/local viewer/);
  });

  it("auto-fixes dangling references and says what it changed", async () => {
    const client = await connect();
    const bad = structuredClone(jwtAuthDiagram);
    bad.edges[0]!.target = "nowhere";
    bad.steps[2]!.stepNumber = 70;
    bad.steps[0]!.activeNodeIds.push("ghost-node");
    const res = await client.callTool({ name: "create_visual_explanation", arguments: asArgs(bad) });
    expect(res.isError).toBeFalsy();
    const text = (res.content as TextContent[])[0]!.text;
    expect(text).toMatch(/Auto-fixed \d+ problem/);
    expect(text).toMatch(/target "nowhere" is not a node on this level/);
    expect(text).toMatch(/removed unknown node id "ghost-node"/);
    const { url, fixes } = res.structuredContent as { url: string; fixes: string[] };
    expect(fixes.length).toBeGreaterThan(0);
    const decoded = decodeShareHash(new URL(url).hash);
    expect(decoded?.ok && decoded.state.diagram.edges.some((e) => e.target === "nowhere")).toBe(false);
  });

  it("returns path-level errors for what it can't fix", async () => {
    const client = await connect();
    const bad = structuredClone(jwtAuthDiagram) as unknown as { steps: { narration?: string }[]; meta: { diagramType: string } };
    delete bad.steps[1]!.narration;
    bad.meta.diagramType = "mindmap";
    const res = await client.callTool({ name: "create_visual_explanation", arguments: asArgs(bad) });
    expect(res.isError).toBe(true);
    const text = (res.content as TextContent[])[0]!.text;
    expect(text).toMatch(/- steps\.1\.narration:/);
    expect(text).toMatch(/- meta\.diagramType:/);
  });

  it("rejects more than 8 top-level nodes", async () => {
    const client = await connect();
    const bad = structuredClone(jwtAuthDiagram);
    bad.nodes.push(...[1, 2].map((i) => ({ id: `extra-${i}`, label: `Extra ${i}` })));
    const res = await client.callTool({ name: "create_visual_explanation", arguments: asArgs(bad) });
    expect(res.isError).toBe(true);
  });
});

describe("config", () => {
  it("rejects non-http base URLs", () => {
    expect(() => loadConfig({ EXPLAINER_BASE_URL: "javascript:alert(1)" })).toThrow(/http or https/);
    expect(loadConfig({})).toEqual({ baseUrl: "https://web-six-navy-99.vercel.app", local: false });
    expect(loadConfig({ EXPLAINER_BASE_URL: "http://localhost:3000" }).local).toBe(true);
  });
});

describe("client detection", () => {
  it("knows each OS's config locations", () => {
    expect(candidatePaths("claude", { platform: "darwin", home: "/Users/a", env: {} })[0]).toBe(
      "/Users/a/Library/Application Support/Claude/claude_desktop_config.json",
    );
    expect(candidatePaths("claude", { platform: "win32", home: "C:\\Users\\a", env: { APPDATA: "C:\\Users\\a\\AppData\\Roaming" } })[0]).toBe(
      "C:\\Users\\a\\AppData\\Roaming\\Claude\\claude_desktop_config.json",
    );
    expect(candidatePaths("claude", { platform: "linux", home: "/home/a", env: {} })[0]).toBe("/home/a/.config/Claude/claude_desktop_config.json");
    expect(candidatePaths("cursor", { platform: "win32", home: "C:\\Users\\a", env: {} })[0]).toBe("C:\\Users\\a\\.cursor\\mcp.json");
  });

  it("wraps npx in cmd on Windows", () => {
    expect(buildServerEntry({ platform: "win32" })).toEqual({ command: "cmd", args: ["/c", "npx", "-y", "explainer-mcp@latest"] });
    expect(buildServerEntry({ platform: "darwin", baseUrl: "https://x.dev" })).toEqual({
      command: "npx",
      args: ["-y", "explainer-mcp@latest"],
      env: { EXPLAINER_BASE_URL: "https://x.dev" },
    });
  });
});

describe("init", () => {
  const home = () => mkdtempSync(path.join(os.tmpdir(), "explainer-init-"));
  const entry = buildServerEntry({ platform: "linux" });

  it("merges into an existing config, keeps other servers, and backs up", () => {
    const h = home();
    const dir = path.join(h, ".cursor");
    mkdirSync(dir);
    const file = path.join(dir, "mcp.json");
    writeFileSync(file, JSON.stringify({ mcpServers: { github: { command: "gh" } }, other: 1 }));
    const target = detectClient("cursor", { platform: "linux", home: h, env: {} });
    expect(target.status).toBe("configured");

    const first = installEntry(target, "explainer", entry);
    expect(first.kind).toBe("added");
    const written = JSON.parse(readFileSync(file, "utf8"));
    expect(written).toEqual({ mcpServers: { github: { command: "gh" }, explainer: entry }, other: 1 });
    expect(readdirSync(dir).filter((f) => f.includes(".backup-"))).toHaveLength(1);

    expect(installEntry(target, "explainer", entry).kind).toBe("unchanged");
    expect(removeEntry(target, "explainer").kind).toBe("updated");
    expect(JSON.parse(readFileSync(file, "utf8")).mcpServers).toEqual({ github: { command: "gh" } });
  });

  it("creates the file when the app is installed but has no config yet", () => {
    const h = home();
    mkdirSync(path.join(h, ".config", "Claude"), { recursive: true });
    const target = detectClient("claude", { platform: "linux", home: h, env: {} });
    expect(target.status).toBe("installed");
    expect(installEntry(target, "explainer", entry)).toEqual({ kind: "added", backup: undefined });
    expect(JSON.parse(readFileSync(target.configPath, "utf8"))).toEqual({ mcpServers: { explainer: entry } });
  });

  it("never overwrites a config it cannot parse", () => {
    const h = home();
    mkdirSync(path.join(h, ".cursor"));
    const file = path.join(h, ".cursor", "mcp.json");
    writeFileSync(file, "{ broken");
    const result = installEntry(detectClient("cursor", { platform: "linux", home: h, env: {} }), "explainer", entry);
    expect(result.kind).toBe("error");
    expect(readFileSync(file, "utf8")).toBe("{ broken");
  });

  it("dry run writes nothing", () => {
    const h = home();
    mkdirSync(path.join(h, ".cursor"));
    const target = detectClient("cursor", { platform: "linux", home: h, env: {} });
    expect(installEntry(target, "explainer", entry, { dryRun: true }).kind).toBe("added");
    expect(readdirSync(path.join(h, ".cursor"))).toEqual([]);
  });
});

describe("stdio end to end", () => {
  it("runs the built CLI as a real MCP server", async () => {
    const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
    const transport = new StdioClientTransport({ command: process.execPath, args: [cli], stderr: "pipe" });
    const client = new Client({ name: "e2e", version: "0" });
    await client.connect(transport);
    const res = await client.callTool({ name: "create_visual_explanation", arguments: asArgs(jwtAuthDiagram) });
    expect((res.structuredContent as { url: string }).url).toMatch(/\/v#data=/);
    await client.close();
  }, 20_000);
});
