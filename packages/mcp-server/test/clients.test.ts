import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { candidatePaths, detectClient } from "../src/clients.js";
import { buildServerEntry, installEntry, removeEntry, tomlBlock } from "../src/init.js";

const home = () => mkdtempSync(path.join(os.tmpdir(), "explainer-clients-"));
const linux = (h: string, env: NodeJS.ProcessEnv = {}) => ({ platform: "linux" as const, home: h, env });
const entry = buildServerEntry({ platform: "linux", baseUrl: "https://flow.example" });

describe("Codex", () => {
  it("uses $CODEX_HOME/config.toml, default ~/.codex", () => {
    expect(candidatePaths("codex", linux("/home/a"))[0]).toBe("/home/a/.codex/config.toml");
    expect(candidatePaths("codex", linux("/home/a", { CODEX_HOME: "/opt/codex" }))[0]).toBe("/opt/codex/config.toml");
    expect(candidatePaths("codex", { platform: "win32", home: "C:\\Users\\a", env: {} })[0]).toBe("C:\\Users\\a\\.codex\\config.toml");
  });

  it("writes TOML tables", () => {
    expect(tomlBlock("explainer", entry)).toBe(
      [
        "[mcp_servers.explainer]",
        'command = "npx"',
        'args = ["-y", "explainer-mcp@latest"]',
        "startup_timeout_sec = 60",
        "",
        "[mcp_servers.explainer.env]",
        'EXPLAINER_BASE_URL = "https://flow.example"',
      ].join("\n"),
    );
  });

  it("adds, keeps the rest of the file, updates in place, and removes", () => {
    const h = home();
    const dir = path.join(h, ".codex");
    mkdirSync(dir);
    const file = path.join(dir, "config.toml");
    const original = [
      "# my settings",
      'model = "gpt-5"',
      "",
      "[mcp_servers.github]",
      'command = "gh"',
      "",
      "[profiles.fast]",
      'model = "mini"',
      "",
    ].join("\n");
    writeFileSync(file, original);
    const target = detectClient("codex", linux(h));
    expect(target).toMatchObject({ status: "configured", format: "toml" });

    expect(installEntry(target, "explainer", entry).kind).toBe("added");
    const added = readFileSync(file, "utf8");
    expect(added.startsWith(original.trimEnd())).toBe(true);
    expect(added).toContain(tomlBlock("explainer", entry));
    expect(readdirSync(dir).filter((f) => f.includes(".backup-"))).toHaveLength(1);

    expect(installEntry(target, "explainer", entry).kind).toBe("unchanged");

    // A different URL replaces our tables where they are, nothing else moves.
    const moved = buildServerEntry({ platform: "linux", baseUrl: "https://other.example" });
    expect(installEntry(target, "explainer", moved).kind).toBe("updated");
    const updated = readFileSync(file, "utf8");
    expect(updated).toContain('EXPLAINER_BASE_URL = "https://other.example"');
    expect(updated).not.toContain("flow.example");
    expect(updated.match(/\[mcp_servers\.explainer\]/g)).toHaveLength(1);
    expect(updated).toContain("[profiles.fast]");

    expect(removeEntry(target, "explainer").kind).toBe("updated");
    expect(readFileSync(file, "utf8")).toBe(original);
    expect(removeEntry(target, "explainer").kind).toBe("unchanged");
  });

  it("creates config.toml when ~/.codex exists", () => {
    const h = home();
    mkdirSync(path.join(h, ".codex"));
    const target = detectClient("codex", linux(h));
    expect(target.status).toBe("installed");
    expect(installEntry(target, "explainer", entry)).toEqual({ kind: "added", backup: undefined });
    expect(readFileSync(target.configPath, "utf8")).toBe(`${tomlBlock("explainer", entry)}\n`);
  });

  it("refuses to edit a server written as an inline table", () => {
    const h = home();
    mkdirSync(path.join(h, ".codex"));
    const file = path.join(h, ".codex", "config.toml");
    const text = '[mcp_servers]\nexplainer = { command = "npx" }\n';
    writeFileSync(file, text);
    expect(installEntry(detectClient("codex", linux(h)), "explainer", entry).kind).toBe("error");
    expect(readFileSync(file, "utf8")).toBe(text);
  });
});

describe("Antigravity", () => {
  it("prefers ~/.gemini/config/mcp_config.json", () => {
    expect(candidatePaths("antigravity", linux("/home/a"))).toEqual([
      "/home/a/.gemini/config/mcp_config.json",
      "/home/a/.gemini/antigravity/mcp_config.json",
    ]);
  });

  it("writes the current location when only an Antigravity folder exists", () => {
    const h = home();
    mkdirSync(path.join(h, ".gemini", "antigravity-ide"), { recursive: true });
    const target = detectClient("antigravity", linux(h));
    expect(target).toMatchObject({ status: "installed", format: "json", configPath: path.join(h, ".gemini", "config", "mcp_config.json") });
    expect(installEntry(target, "explainer", entry).kind).toBe("added");
    expect(JSON.parse(readFileSync(target.configPath, "utf8"))).toEqual({ mcpServers: { explainer: entry } });
  });

  it("edits an older config where it already is", () => {
    const h = home();
    mkdirSync(path.join(h, ".gemini", "antigravity"), { recursive: true });
    const old = path.join(h, ".gemini", "antigravity", "mcp_config.json");
    writeFileSync(old, JSON.stringify({ mcpServers: { db: { command: "db" } } }));
    const target = detectClient("antigravity", linux(h));
    expect(target).toMatchObject({ status: "configured", configPath: old });
    installEntry(target, "explainer", entry);
    expect(JSON.parse(readFileSync(old, "utf8")).mcpServers).toEqual({ db: { command: "db" }, explainer: entry });
  });

  it("is not found when ~/.gemini has no Antigravity folders", () => {
    const h = home();
    mkdirSync(path.join(h, ".gemini"));
    expect(detectClient("antigravity", linux(h)).status).toBe("missing");
  });
});
