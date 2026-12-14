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
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, "utf8");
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
  const read = readConfig(target.configPath);
  if (!read.ok) return { kind: "error", message: `${target.configPath} is ${read.message}` };
  const servers = read.data.mcpServers;
  if (!isObject(servers) || !(name in servers)) return { kind: "unchanged" };
  const { [name]: _removed, ...rest } = servers;
  if (opts.dryRun) return { kind: "updated" };
  const backup = writeConfig(target.configPath, { ...read.data, mcpServers: rest }, true);
  return { kind: "updated", backup };
}
