import { existsSync } from "node:fs";
import path from "node:path";

export type ClientId = "claude" | "cursor" | "codex" | "antigravity";
export const CLIENT_IDS: readonly ClientId[] = ["claude", "cursor", "codex", "antigravity"];

export const CLIENT_NAMES: Record<ClientId, string> = {
  claude: "Claude Desktop",
  cursor: "Cursor",
  codex: "Codex",
  antigravity: "Antigravity",
};

/** Codex keeps its config in TOML; every other client uses an `mcpServers` JSON object. */
export const configFormat = (id: ClientId): "json" | "toml" => (id === "codex" ? "toml" : "json");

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
  format: "json" | "toml";
  /** "configured": file exists. "installed": app folder exists, file doesn't yet. "missing": neither. */
  status: "configured" | "installed" | "missing";
}

/** Every place a client's config may live on this OS, most likely first. */
export function candidatePaths(id: ClientId, host: Host): string[] {
  const { platform, home, env } = host;
  const p = platform === "win32" ? path.win32 : path.posix;
  if (id === "codex") {
    // Codex CLI and the Codex IDE extension share $CODEX_HOME/config.toml (default ~/.codex).
    return [p.join(env.CODEX_HOME || p.join(home, ".codex"), "config.toml")];
  }
  if (id === "antigravity") {
    // Current builds read ~/.gemini/config/mcp_config.json. Early builds used ~/.gemini/antigravity/.
    return [p.join(home, ".gemini", "config", "mcp_config.json"), p.join(home, ".gemini", "antigravity", "mcp_config.json")];
  }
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

/** Folders whose presence means Antigravity is installed even if its config file doesn't exist yet. */
function antigravityMarkers(host: Host): string[] {
  const p = host.platform === "win32" ? path.win32 : path.posix;
  return ["config", "antigravity", "antigravity-ide", "antigravity-cli"].map((d) => p.join(host.home, ".gemini", d));
}

export function detectClient(id: ClientId, host: Host, exists: (f: string) => boolean = existsSync): ClientTarget {
  const base = { id, name: CLIENT_NAMES[id], format: configFormat(id) };
  const candidates = candidatePaths(id, host);
  const configured = candidates.find((c) => exists(c));
  if (configured) return { ...base, configPath: configured, status: "configured" };
  if (id === "antigravity") {
    // A new Antigravity config always goes to the current location.
    if (antigravityMarkers(host).some((d) => exists(d))) return { ...base, configPath: candidates[0]!, status: "installed" };
  } else {
    const dirname = host.platform === "win32" ? path.win32.dirname : path.posix.dirname;
    const installed = candidates.find((c) => exists(dirname(c)));
    if (installed) return { ...base, configPath: installed, status: "installed" };
  }
  return { ...base, configPath: candidates[0]!, status: "missing" };
}
