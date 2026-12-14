export const DEFAULT_BASE_URL = "http://localhost:3000";

export interface ServerConfig {
  baseUrl: string;
  /** True when links point at a viewer on this machine. */
  local: boolean;
}

/**
 * `EXPLAINER_BASE_URL` selects a hosted viewer, e.g. https://explain.example.com.
 * Unset, links target the local dev viewer. Only http(s) is accepted.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const raw = env.EXPLAINER_BASE_URL?.trim() || DEFAULT_BASE_URL;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`EXPLAINER_BASE_URL is not a valid URL: "${raw}"`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`EXPLAINER_BASE_URL must use http or https, got "${url.protocol}"`);
  }
  const local = ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(url.hostname);
  return { baseUrl: url.toString().replace(/\/+$/, ""), local };
}
