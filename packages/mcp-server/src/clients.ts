import { existsSync } from "node:fs";
import path from "node:path";

export type ClientId = "claude" | "cursor";
export const CLIENT_IDS: readonly ClientId[] = ["claude", "cursor"];

export interface Host {
  platform: NodeJS.Platform;
  home: string;
  env: NodeJS.ProcessEnv;
}

export interface ClientTarget {
  id: ClientId;
  name: string;
  /** Config file we will read and write. */
  configPath: string;
  /** "configured": file exists. "installed": app folder exists, file doesn't yet. "missing": neither. */
  status: "configured" | "installed" | "missing";
}

/** Every place a client's config may live on this OS, most likely first. */
export function candidatePaths(id: ClientId, host: Host): string[] {
  const { platform, home, env } = host;
  const p = platform === "win32" ? path.win32 : path.posix;
  if (id === "cursor") {
    // Cursor uses ~/.cursor/mcp.json on every OS (%USERPROFILE%\.cursor on Windows).
    return [p.join(home, ".cursor", "mcp.json")];
  }
  switch (platform) {
    case "darwin":
      return [p.join(home, "Library", "Application Support", "Claude", "claude_desktop_config.json")];
    case "win32": {
      const appData = env.APPDATA ?? p.join(home, "AppData", "Roaming");
      const localAppData = env.LOCALAPPDATA ?? p.join(home, "AppData", "Local");
      return [
        p.join(appData, "Claude", "claude_desktop_config.json"),
        // Microsoft Store builds are sandboxed into a virtualised AppData folder.
        p.join(localAppData, "Packages", "Claude_pzs8sxrjxfjjc", "LocalCache", "Roaming", "Claude", "claude_desktop_config.json"),
      ];
    }
    default: {
      const xdg = env.XDG_CONFIG_HOME || p.join(home, ".config");
      return [p.join(xdg, "Claude", "claude_desktop_config.json")];
    }
  }
}

export function detectClient(id: ClientId, host: Host, exists: (f: string) => boolean = existsSync): ClientTarget {
  const name = id === "claude" ? "Claude Desktop" : "Cursor";
  const candidates = candidatePaths(id, host);
  const dirname = host.platform === "win32" ? path.win32.dirname : path.posix.dirname;
  const configured = candidates.find((c) => exists(c));
  if (configured) return { id, name, configPath: configured, status: "configured" };
  const installed = candidates.find((c) => exists(dirname(c)));
  if (installed) return { id, name, configPath: installed, status: "installed" };
  return { id, name, configPath: candidates[0]!, status: "missing" };
}
