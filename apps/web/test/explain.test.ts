import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "../app/api/explain/route";
import { loadGithubContext, parseGithubUrl } from "../lib/explain/github";
import { extractJson, systemPrompt, userPrompt } from "../lib/explain/prompt";

describe("parseGithubUrl", () => {
  it("reads repo, tree and blob links", () => {
    expect(parseGithubUrl("github.com/expressjs/express")).toEqual({ owner: "expressjs", repo: "express", kind: "repo" });
    expect(parseGithubUrl("https://github.com/a/b.git")).toMatchObject({ repo: "b", kind: "repo" });
    expect(parseGithubUrl("https://github.com/a/b/tree/dev/src/lib")).toEqual({ owner: "a", repo: "b", ref: "dev", path: "src/lib", kind: "tree" });
    expect(parseGithubUrl("https://github.com/a/b/blob/main/x.ts")).toEqual({ owner: "a", repo: "b", ref: "main", path: "x.ts", kind: "blob" });
  });
  it("rejects other hosts and bare owners", () => {
    expect(parseGithubUrl("https://gitlab.com/a/b")).toBeNull();
    expect(parseGithubUrl("https://github.com/a")).toBeNull();
    expect(parseGithubUrl("not a url")).toBeNull();
  });
});

describe("loadGithubContext", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("bundles the README, tree and the most relevant source files", async () => {
    const tree = [
      "README.md",
      "package.json",
      "src/index.ts",
      "src/router.ts",
      "src/utils/strings.ts",
      "test/index.test.ts",
      "node_modules/x/index.js",
      "dist/index.js",
      "logo.png",
    ].map((path) => ({ path, type: "blob", size: 100 }));
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith("/repos/acme/app")) return Response.json({ default_branch: "main", description: "Demo", full_name: "acme/app", html_url: "" });
      if (url.includes("/git/trees/")) return Response.json({ tree, truncated: false });
      if (url.startsWith("https://raw.githubusercontent.com/acme/app/main/")) return new Response(`// ${url.split("/main/")[1]}`);
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const status: string[] = [];
    const ctx = await loadGithubContext("https://github.com/acme/app", (s) => status.push(s));
    expect(ctx.label).toBe("acme/app");
    expect(ctx.blobBase).toBe("https://github.com/acme/app/blob/main/");
    expect(ctx.files).toEqual(expect.arrayContaining(["src/index.ts", "src/router.ts", "package.json"]));
    expect(ctx.files).not.toContain("test/index.test.ts");
    expect(ctx.files).not.toContain("dist/index.js");
    expect(ctx.text).toContain('<file path="README.md">');
    expect(ctx.text).not.toContain("node_modules");
    expect(status[0]).toMatch(/Listing files/);
  });

  it("explains a 404 in plain words", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    await expect(loadGithubContext("https://github.com/acme/missing", () => {})).rejects.toThrow(/not found/);
  });
});

describe("prompts", () => {
  it("embeds the JSON Schema and audience guidance", () => {
    expect(systemPrompt()).toContain('"schemaVersion"');
    expect(userPrompt({ source: "topic", material: "Tides", audience: "beginner" })).toMatch(/new to this/);
    expect(userPrompt({ source: "code", material: "x()", focus: "why?", audience: "expert" })).toContain("Focus on this question: why?");
  });
  it("extracts JSON even with stray fences", () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(() => extractJson("no json here")).toThrow();
  });
});

describe("/api/explain", () => {
  it("reports whether the server has a key", async () => {
    const prev = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    expect(await GET().json()).toMatchObject({ serverKey: false });
    if (prev) process.env.ANTHROPIC_API_KEY = prev;
  });
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    POST(new Request("http://x/api/explain", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json", ...headers } }));

  it("asks for a key when none is available", async () => {
    const prev = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    const res = await post({ source: "topic", input: "Tides", audience: "beginner" });
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ code: "NO_KEY" });
    if (prev) process.env.ANTHROPIC_API_KEY = prev;
  });
  it("rejects empty or oversized input before calling anything", async () => {
    expect((await post({ source: "topic", input: "  " }, { "x-anthropic-key": "k" })).status).toBe(400);
    expect((await post({ source: "topic", input: "x".repeat(3000) }, { "x-anthropic-key": "k" })).status).toBe(400);
    expect((await post({ source: "nope", input: "x" }, { "x-anthropic-key": "k" })).status).toBe(400);
  });
});
