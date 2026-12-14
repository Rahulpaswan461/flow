import { chmodSync, constants, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ClientTarget } from "./clients.js";

export const DEFAULT_SERVER_NAME = "explainer";
export const PACKAGE_NAME = "explainer-mcp";

export interface ServerEntry {
  command: string;
  args: string[];
  env?: Record<string, string>;
}

export interface EntryOptions {
  platform: NodeJS.Platform;
  /** Hosted viewer URL to bake into the entry's env. Omit for the local default. */
  baseUrl?: string | undefined;
  /** Run this checkout's built CLI with node instead of `npx explainer-mcp`. */
  localCliPath?: string | undefined;
  nodePath?: string | undefined;
}

/** The `mcpServers.<name>` value written into a client's config. */
export function buildServerEntry(opts: EntryOptions): ServerEntry {
  const env = opts.baseUrl ? { EXPLAINER_BASE_URL: opts.baseUrl } : undefined;
  if (opts.localCliPath) {
    return { command: opts.nodePath ?? process.execPath, args: [opts.localCliPath], ...(env ? { env } : {}) };
  }
  const npx = ["-y", `${PACKAGE_NAME}@latest`];
  // GUI apps on Windows can't spawn the npx.cmd shim directly; go through cmd.
  const entry: ServerEntry =
    opts.platform === "win32" ? { command: "cmd", args: ["/c", "npx", ...npx] } : { command: "npx", args: npx };
  return env ? { ...entry, env } : entry;
}

export type InstallOutcome =
  | { kind: "added" | "updated"; backup?: string | undefined }
  | { kind: "unchanged" }
  | { kind: "error"; message: string };

type JsonObject = Record<string, unknown>;
const isObject = (v: unknown): v is JsonObject => typeof v === "object" && v !== null && !Array.isArray(v);

/** Read a config file. Missing → {}. Unparseable → error, and we never write over it. */
function readConfig(file: string): { ok: true; data: JsonObject; existed: boolean } | { ok: false; message: string } {
  if (!existsSync(file)) return { ok: true, data: {}, existed: false };
  const text = readFileSync(file, "utf8");
  if (text.trim() === "") return { ok: true, data: {}, existed: true };
  try {
    const data: unknown = JSON.parse(text);
    if (!isObject(data)) return { ok: false, message: "top level is not a JSON object" };
    return { ok: true, data, existed: true };
  } catch (err) {
    return { ok: false, message: `not valid JSON (${(err as Error).message}). Fix or move it, then run init again` };
  }
}

const timestamp = (d = new Date()) => d.toISOString().replace(/[-:]/g, "").replace(/\..+/, "").replace("T", "-");

/** Back up, then write atomically (temp file + rename) so a crash can't leave half a config. */
function writeConfig(file: string, data: JsonObject, existed: boolean): string | undefined {
  return writeText(file, `${JSON.stringify(data, null, 2)}\n`, existed);
}

function writeText(file: string, text: string, existed: boolean): string | undefined {
  mkdirSync(path.dirname(file), { recursive: true });
  let backup: string | undefined;
  let mode: number | undefined;
  if (existed) {
    backup = `${file}.backup-${timestamp()}`;
    for (let n = 1; existsSync(backup); n++) backup = `${file}.backup-${timestamp()}-${n}`;
    copyFileSync(file, backup, constants.COPYFILE_EXCL);
    mode = statSync(file).mode;
  }
  const tmp = `${file}.tmp-${process.pid}`;
  writeFileSync(tmp, text, "utf8");
  if (mode !== undefined) chmodSync(tmp, mode);
  renameSync(tmp, file);
  return backup;
}

const sameEntry = (a: unknown, b: ServerEntry) => JSON.stringify(a) === JSON.stringify(b);

export function installEntry(
  target: ClientTarget,
  name: string,
  entry: ServerEntry,
  opts: { dryRun?: boolean | undefined } = {},
): InstallOutcome {
  if (target.format === "toml") return installToml(target.configPath, name, entry, opts);
  const read = readConfig(target.configPath);
  if (!read.ok) return { kind: "error", message: `${target.configPath} is ${read.message}` };
  const config = read.data;
  if (config.mcpServers !== undefined && !isObject(config.mcpServers)) {
    return { kind: "error", message: `"mcpServers" in ${target.configPath} is not an object; left untouched` };
  }
  const servers: JsonObject = { ...(config.mcpServers ?? {}) };
  const previous = servers[name];
  if (previous !== undefined && sameEntry(previous, entry)) return { kind: "unchanged" };

  servers[name] = entry;
  const kind = previous === undefined ? "added" : "updated";
  if (opts.dryRun) return { kind };
  const backup = writeConfig(target.configPath, { ...config, mcpServers: servers }, read.existed);
  return { kind, backup };
}

export function removeEntry(target: ClientTarget, name: string, opts: { dryRun?: boolean | undefined } = {}): InstallOutcome {
  if (!existsSync(target.configPath)) return { kind: "unchanged" };
  if (target.format === "toml") return removeToml(target.configPath, name, opts);
  const read = readConfig(target.configPath);
  if (!read.ok) return { kind: "error", message: `${target.configPath} is ${read.message}` };
  const servers = read.data.mcpServers;
  if (!isObject(servers) || !(name in servers)) return { kind: "unchanged" };
  const { [name]: _removed, ...rest } = servers;
  if (opts.dryRun) return { kind: "updated" };
  const backup = writeConfig(target.configPath, { ...read.data, mcpServers: rest }, true);
  return { kind: "updated", backup };
}

// ── Codex (TOML) ────────────────────────────────────────────────────────────
// Codex keeps MCP servers in ~/.codex/config.toml as [mcp_servers.<name>] tables. We edit the
// text instead of re-serialising it, so the user's comments, order and other settings survive.

const BARE_KEY = /^[A-Za-z0-9_-]+$/;
const tomlKey = (k: string) => (BARE_KEY.test(k) ? k : JSON.stringify(k));
// JSON string escapes are valid TOML basic-string escapes.
const tomlString = (v: string) => JSON.stringify(v);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The TOML tables for one server entry. */
export function tomlBlock(name: string, entry: ServerEntry): string {
  const key = tomlKey(name);
  const lines = [
    `[mcp_servers.${key}]`,
    `command = ${tomlString(entry.command)}`,
    `args = [${entry.args.map(tomlString).join(", ")}]`,
    // Codex allows 10 s by default; the first `npx` run downloads the package and can take longer.
    "startup_timeout_sec = 60",
  ];
  if (entry.env && Object.keys(entry.env).length > 0) {
    lines.push("", `[mcp_servers.${key}.env]`);
    for (const [k, v] of Object.entries(entry.env)) lines.push(`${tomlKey(k)} = ${tomlString(v)}`);
  }
  return lines.join("\n");
}

interface TomlScan {
  lines: string[];
  /** [start, end) line ranges of our server's tables, trailing blank lines included. */
  ranges: Array<[number, number]>;
  /** The server is also defined in a form we don't edit (inline table or dotted key). */
  inline: boolean;
}

function scanToml(text: string, name: string): TomlScan {
  const lines = text.split(/\r?\n/);
  const nameRe = `(?:${escapeRe(name)}|"${escapeRe(name)}"|'${escapeRe(name)}')`;
  const ours = new RegExp(`^\\s*\\[\\s*mcp_servers\\s*\\.\\s*${nameRe}\\s*(?:\\.[^\\]]*)?\\]\\s*(?:#.*)?$`);
  const anyHeader = /^\s*\[/;
  const inlineInTable = new RegExp(`^\\s*${nameRe}\\s*[.=]`);
  const dottedAtRoot = new RegExp(`^\\s*mcp_servers\\s*\\.\\s*${nameRe}\\s*[.=]`);
  const ranges: Array<[number, number]> = [];
  let inline = false;
  let table = ""; // current table header ("" = root)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (ours.test(line)) {
      let j = i + 1;
      while (j < lines.length && !anyHeader.test(lines[j]!)) j++;
      ranges.push([i, j]);
      table = "ours";
      i = j - 1;
      continue;
    }
    if (anyHeader.test(line)) {
      table = line.trim().replace(/\s+/g, "");
      continue;
    }
    if ((table === "" && dottedAtRoot.test(line)) || (table.startsWith("[mcp_servers]") && inlineInTable.test(line))) inline = true;
  }
  return { lines, ranges, inline };
}

const normalise = (text: string) =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("#"))
    .join("\n");

function readToml(file: string): { text: string; existed: boolean } {
  return existsSync(file) ? { text: readFileSync(file, "utf8"), existed: true } : { text: "", existed: false };
}

function installToml(file: string, name: string, entry: ServerEntry, opts: { dryRun?: boolean | undefined }): InstallOutcome {
  const { text, existed } = readToml(file);
  const scan = scanToml(text, name);
  if (scan.inline) {
    return { kind: "error", message: `"${name}" in ${file} is written in a form init can't edit; remove it and run init again` };
  }
  const block = tomlBlock(name, entry);
  const current = scan.ranges.map(([a, b]) => scan.lines.slice(a, b).join("\n")).join("\n");
  if (scan.ranges.length > 0 && normalise(current) === normalise(block)) return { kind: "unchanged" };

  const kind = scan.ranges.length === 0 ? "added" : "updated";
  if (opts.dryRun) return { kind };
  const kept = dropRanges(scan);
  let next: string;
  if (kind === "updated") {
    const at = scan.ranges[0]![0];
    const before = kept.slice(0, at);
    const after = kept.slice(at);
    next = [...before, ...block.split("\n"), ...(after.length > 0 ? ["", ...after] : [])].join("\n");
  } else {
    const body = text.replace(/\s+$/, "");
    next = body === "" ? block : `${body}\n\n${block}`;
  }
  const backup = writeText(file, `${next.replace(/\s+$/, "")}\n`, existed);
  return { kind, backup };
}

function dropRanges(scan: TomlScan): string[] {
  const drop = new Set<number>();
  for (const [a, b] of scan.ranges) for (let i = a; i < b; i++) drop.add(i);
  return scan.lines.filter((_, i) => !drop.has(i));
}

function removeToml(file: string, name: string, opts: { dryRun?: boolean | undefined }): InstallOutcome {
  const { text } = readToml(file);
  const scan = scanToml(text, name);
  if (scan.ranges.length === 0) {
    return scan.inline
      ? { kind: "error", message: `"${name}" in ${file} is written in a form init can't edit; remove it by hand` }
      : { kind: "unchanged" };
  }
  if (opts.dryRun) return { kind: "updated" };
  const next = dropRanges(scan).join("\n").replace(/\n{3,}/g, "\n\n").replace(/\s+$/, "");
  const backup = writeText(file, next === "" ? "" : `${next}\n`, true);
  return { kind: "updated", backup };
}
