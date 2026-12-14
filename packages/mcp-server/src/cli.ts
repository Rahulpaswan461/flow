#!/usr/bin/env node
import os from "node:os";
import { fileURLToPath } from "node:url";
import { Command, Option } from "commander";
import { CLIENT_IDS, type ClientId, detectClient, type Host } from "./clients.js";
import { DEFAULT_BASE_URL, LOCAL_BASE_URL, loadConfig } from "./config.js";
import { buildServerEntry, DEFAULT_SERVER_NAME, type InstallOutcome, installEntry, removeEntry, tomlBlock } from "./init.js";
import { startStdioServer } from "./server.js";
import { VERSION } from "./version.js";

// `explainer-mcp config | head` closes stdout early; that's not an error.
process.stdout.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EPIPE") process.exit(0);
  throw err;
});

const host: Host = { platform: process.platform, home: os.homedir(), env: process.env };
const out = (line = "") => process.stdout.write(`${line}\n`);
const dim = (s: string) => (process.stdout.isTTY ? `\x1b[2m${s}\x1b[0m` : s);
const ok = (s: string) => (process.stdout.isTTY ? `\x1b[32m${s}\x1b[0m` : s);
const warn = (s: string) => (process.stdout.isTTY ? `\x1b[33m${s}\x1b[0m` : s);

const program = new Command()
  .name("explainer-mcp")
  .description("MCP server that turns explanations into interactive, step-by-step diagrams.")
  .version(VERSION);

program
  .command("serve", { isDefault: true })
  .description("Run the MCP server over stdio (what Claude Desktop, Cursor, Codex and Antigravity launch).")
  .action(async () => {
    if (process.stdin.isTTY) {
      console.error("explainer-mcp speaks MCP over stdio and is meant to be launched by an MCP client.");
      console.error("To add it to Claude Desktop, Cursor, Codex or Antigravity, run:  npx explainer-mcp init\n");
    }
    await startStdioServer();
  });

const clientOption = new Option("-c, --client <client>", "which client to configure")
  .choices([...CLIENT_IDS, "all"])
  .default("all");

program
  .command("init")
  .description("Add this server to Claude Desktop, Cursor, Codex and Antigravity (whichever are installed). Existing configs are backed up first.")
  .addOption(clientOption)
  .option("-u, --base-url <url>", `viewer URL to write as EXPLAINER_BASE_URL (default: ${DEFAULT_BASE_URL}, or ${LOCAL_BASE_URL} with --local)`)
  .option("-n, --name <name>", "key to use under mcpServers", DEFAULT_SERVER_NAME)
  .option("--local", "launch this checkout's built CLI with node instead of `npx explainer-mcp` (for development)")
  .option("--dry-run", "show what would change without writing anything")
  .action((opts: { client: ClientId | "all"; baseUrl?: string; name: string; local?: boolean; dryRun?: boolean }) => {
    // A dev checkout (--local) links to the dev viewer unless a URL is given.
    if (!opts.baseUrl && opts.local) opts.baseUrl = LOCAL_BASE_URL;
    if (opts.baseUrl) loadConfig({ EXPLAINER_BASE_URL: opts.baseUrl }); // validates, throws on bad input
    const entry = buildServerEntry({
      platform: host.platform,
      baseUrl: opts.baseUrl,
      localCliPath: opts.local ? fileURLToPath(import.meta.url) : undefined,
    });
    const explicit = opts.client !== "all";
    const ids = explicit ? [opts.client as ClientId] : CLIENT_IDS;

    out(`explainer-mcp init${opts.dryRun ? warn(" (dry run, nothing will be written)") : ""}`);
    out();
    let touched = 0;
    let failed = 0;
    for (const id of ids) {
      const target = detectClient(id, host);
      if (target.status === "missing" && !explicit) {
        out(`  ${dim("–")} ${target.name}: not found ${dim(`(${target.configPath})`)}`);
        continue;
      }
      const result = installEntry(target, opts.name, entry, { dryRun: opts.dryRun });
      report(target.name, target.configPath, result, opts.dryRun);
      if (result.kind === "error") failed++;
      else if (result.kind !== "unchanged") touched++;
    }

    out();
    out(dim("  Entry:"));
    out(dim(JSON.stringify({ [opts.name]: entry }, null, 2).replace(/^/gm, "    ")));
    out();
    if (touched > 0 && !opts.dryRun) {
      out("  Next: fully quit and reopen the app(s) (start a new Codex session), then ask:");
      out("  \"Visually explain how JWT refresh tokens work.\"");
    }
    const linkBase = loadConfig({ EXPLAINER_BASE_URL: opts.baseUrl }).baseUrl;
    out(dim(`  Links will open ${linkBase}/v${linkBase === LOCAL_BASE_URL ? " (start the viewer with \`pnpm dev\`)" : ""}.`));
    if (failed > 0) process.exitCode = 1;
  });

program
  .command("remove")
  .description("Remove this server from Claude Desktop, Cursor, Codex and Antigravity (configs are backed up first).")
  .addOption(clientOption)
  .option("-n, --name <name>", "key under mcpServers", DEFAULT_SERVER_NAME)
  .option("--dry-run", "show what would change without writing anything")
  .action((opts: { client: ClientId | "all"; name: string; dryRun?: boolean }) => {
    const ids = opts.client === "all" ? CLIENT_IDS : [opts.client];
    for (const id of ids) {
      const target = detectClient(id, host);
      const result = removeEntry(target, opts.name, { dryRun: opts.dryRun });
      if (result.kind === "updated") {
        out(`  ${ok("✓")} ${target.name}: removed "${opts.name}"${result.backup ? dim(` (backup: ${result.backup})`) : ""}`);
      } else if (result.kind === "error") {
        out(`  ${warn("✗")} ${target.name}: ${result.message}`);
        process.exitCode = 1;
      } else out(`  ${dim("–")} ${target.name}: nothing to remove`);
    }
  });

program
  .command("config")
  .description("Print the entry to paste into any other MCP client by hand (JSON, or TOML with --toml for Codex).")
  .option("-u, --base-url <url>", "hosted viewer URL")
  .option("-n, --name <name>", "key under mcpServers", DEFAULT_SERVER_NAME)
  .option("--toml", "print Codex's config.toml format")
  .action((opts: { baseUrl?: string; name: string; toml?: boolean }) => {
    const entry = buildServerEntry({ platform: host.platform, baseUrl: opts.baseUrl });
    out(opts.toml ? tomlBlock(opts.name, entry) : JSON.stringify({ mcpServers: { [opts.name]: entry } }, null, 2));
  });

function report(name: string, file: string, result: InstallOutcome, dryRun?: boolean) {
  const verb = dryRun ? "would be " : "";
  switch (result.kind) {
    case "added":
    case "updated":
      out(`  ${ok("✓")} ${name}: ${verb}${result.kind} ${dim(file)}`);
      if (result.backup) out(`      ${dim(`backup: ${result.backup}`)}`);
      break;
    case "unchanged":
      out(`  ${ok("✓")} ${name}: already set up ${dim(file)}`);
      break;
    case "error":
      out(`  ${warn("✗")} ${name}: ${result.message}`);
  }
}

program.parseAsync().catch((err: unknown) => {
  console.error(`explainer-mcp: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
