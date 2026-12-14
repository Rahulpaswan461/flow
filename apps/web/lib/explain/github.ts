/**
 * Turns a GitHub URL into a compact text bundle Claude can read: the README,
 * a file tree and the source files most likely to explain how the code works.
 * Server-only (uses the GitHub REST API; set GITHUB_TOKEN for higher rate limits).
 */

export interface GithubTarget {
  owner: string;
  repo: string;
  ref?: string;
  path?: string;
  kind: "repo" | "tree" | "blob";
}

export interface RepoContext {
  label: string;
  url: string;
  text: string;
  files: string[];
  /** Prefix for links to files, e.g. https://github.com/o/r/blob/main/ */
  blobBase: string;
}

const MAX_FILE_BYTES = 40_000;
const MAX_TOTAL_CHARS = 110_000;
const MAX_FILES = 12;
const MAX_TREE_LINES = 250;

const CODE_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|rb|php|cs|swift|c|cc|cpp|h|hpp|scala|ex|exs|vue|svelte|sql|sh|lua|dart)$/i;
const MANIFESTS =
  /(^|\/)(package\.json|pyproject\.toml|go\.mod|Cargo\.toml|pom\.xml|build\.gradle(\.kts)?|Gemfile|composer\.json|requirements\.txt)$/;
const SKIP =
  /(^|\/)(node_modules|dist|build|out|vendor|\.next|coverage|__pycache__|\.git|target|third_party|fixtures?|examples?|docs?|benchmarks?)\/|(\.min\.|\.d\.ts$|\.lock$|lock\.json$|\.snap$)|(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\.[a-z]+$/i;
const ENTRY =
  /(^|\/)(index|main|app|server|cli|router|routes?|handler|api|core|lib|mod|init|__init__|entry|client|service|controller|store|engine)\.[a-z]+$/i;

export function parseGithubUrl(input: string): GithubTarget | null {
  let url: URL;
  try {
    url = new URL(input.trim().replace(/^(?!https?:\/\/)/, "https://"));
  } catch {
    return null;
  }
  if (!/^(www\.)?github\.com$/i.test(url.hostname)) return null;
  const [owner, rawRepo, kind, ref, ...rest] = url.pathname.split("/").filter(Boolean);
  if (!owner || !rawRepo) return null;
  const repo = rawRepo.replace(/\.git$/, "");
  if ((kind === "tree" || kind === "blob") && ref) {
    const path = rest.join("/");
    return { owner, repo, ref, kind, ...(path ? { path } : {}) };
  }
  return { owner, repo, kind: "repo" };
}

export class GithubError extends Error {}

async function gh<T>(path: string): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "flow-explainer" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, { headers, cache: "no-store" });
  if (res.status === 404) throw new GithubError("Repository or path not found. Private repos are not supported yet.");
  if (res.status === 403 || res.status === 429)
    throw new GithubError("GitHub rate limit reached. Try again in a few minutes, or set GITHUB_TOKEN on the server.");
  if (!res.ok) throw new GithubError(`GitHub returned ${res.status}.`);
  return (await res.json()) as T;
}

async function raw(t: GithubTarget, ref: string, path: string): Promise<string | null> {
  const res = await fetch(
    `https://raw.githubusercontent.com/${t.owner}/${t.repo}/${encodeURIComponent(ref)}/${path.split("/").map(encodeURIComponent).join("/")}`,
    { cache: "no-store" },
  );
  if (!res.ok) return null;
  const text = await res.text();
  return text.length > MAX_FILE_BYTES ? `${text.slice(0, MAX_FILE_BYTES)}\n… (truncated)` : text;
}

interface TreeEntry {
  path: string;
  type: "blob" | "tree" | "commit";
  size?: number;
}

function score(path: string, scope: string): number {
  const depth = path.slice(scope.length).split("/").length;
  let s = 10 - Math.min(depth, 8);
  if (ENTRY.test(path)) s += 8;
  if (/(^|\/)(src|lib|app|pkg|cmd|internal|server|core)\//.test(path)) s += 3;
  if (MANIFESTS.test(path)) s += 6;
  if (/config|constants|types?\.|\.css$|migrations?\//i.test(path)) s -= 4;
  return s;
}

/** Fetch what Claude needs to explain a repo, folder or single file. */
export async function loadGithubContext(input: string, onStatus: (s: string) => void): Promise<RepoContext> {
  const t = parseGithubUrl(input);
  if (!t) throw new GithubError("That doesn't look like a GitHub URL. Try https://github.com/owner/repo");
  const meta = await gh<{ default_branch: string; description: string | null; full_name: string; html_url: string }>(
    `/repos/${t.owner}/${t.repo}`,
  );
  const ref = t.ref ?? meta.default_branch;
  const label = `${meta.full_name}${t.path ? `/${t.path}` : ""}`;
  const url = input.trim();
  const blobBase = `https://github.com/${meta.full_name}/blob/${ref}/`;

  if (t.kind === "blob" && t.path) {
    onStatus(`Reading ${t.path}`);
    const body = await raw(t, ref, t.path);
    if (body == null) throw new GithubError("Couldn't read that file.");
    return {
      label,
      url,
      blobBase,
      files: [t.path],
      text: `Repository: ${meta.full_name}\nFile: ${t.path}\n\n<file path="${t.path}">\n${body}\n</file>`,
    };
  }

  onStatus(`Listing files in ${meta.full_name}`);
  const tree = await gh<{ tree: TreeEntry[]; truncated: boolean }>(
    `/repos/${t.owner}/${t.repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
  );
  const scope = t.path ? `${t.path.replace(/\/$/, "")}/` : "";
  const blobs = tree.tree.filter((e) => e.type === "blob" && e.path.startsWith(scope));
  if (!blobs.length) throw new GithubError("No files found at that path.");

  const candidates = blobs
    .filter((e) => (CODE_EXT.test(e.path) || MANIFESTS.test(e.path)) && !SKIP.test(e.path) && (e.size ?? 0) < MAX_FILE_BYTES * 2)
    .sort((a, b) => score(b.path, scope) - score(a.path, scope) || a.path.length - b.path.length)
    .slice(0, MAX_FILES);

  const readme = blobs.find((e) => /^readme(\.md|\.rst|\.txt)?$/i.test(e.path.slice(scope.length)));
  const parts: string[] = [
    `Repository: ${meta.full_name}${meta.description ? ` - ${meta.description}` : ""}`,
    `Ref: ${ref}${t.path ? `\nFolder: ${t.path}` : ""}`,
  ];

  const treeLines = blobs.filter((e) => !SKIP.test(e.path)).map((e) => e.path.slice(scope.length));
  parts.push(
    `<file_tree count="${treeLines.length}">\n${treeLines.slice(0, MAX_TREE_LINES).join("\n")}${treeLines.length > MAX_TREE_LINES ? "\n…" : ""}\n</file_tree>`,
  );

  let total = parts.join("\n").length;
  if (readme) {
    onStatus("Reading the README");
    const body = await raw(t, ref, readme.path);
    if (body) {
      const clipped = body.slice(0, 12_000);
      parts.push(`<file path="${readme.path}">\n${clipped}\n</file>`);
      total += clipped.length;
    }
  }

  const files: string[] = [];
  for (const c of candidates) {
    if (total > MAX_TOTAL_CHARS) break;
    onStatus(`Reading ${c.path}`);
    const body = await raw(t, ref, c.path);
    if (!body) continue;
    const clipped = body.slice(0, MAX_TOTAL_CHARS - total);
    parts.push(`<file path="${c.path}">\n${clipped}\n</file>`);
    files.push(c.path);
    total += clipped.length;
  }
  return { label, url, blobBase, files, text: parts.join("\n\n") };
}
