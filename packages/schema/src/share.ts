import LZString from "lz-string";
import type { Diagram } from "./diagram.js";
import { repairDiagram } from "./repair.js";

/**
 * Share-link codec used by both the MCP server and the viewer, so links never
 * drift between them. A link looks like `<base>/v#data=<lz-string>`, where the
 * compressed JSON is `{ v: 1, d: diagram, p: drillDownPath, s: stepIndex }`.
 * The diagram never leaves the URL fragment, so it is not sent to any server.
 */
export interface ShareState {
  diagram: Diagram;
  /** Node ids from the root to the level to open. */
  path: string[];
  /** 0-based step to open at; -1 opens the overview. */
  step: number;
}

export const SHARE_HASH_KEY = "data";
/** Hash keys the decoder accepts. `d` is the viewer's pre-MCP format. */
const ACCEPTED_KEYS = [SHARE_HASH_KEY, "d"] as const;
/** Above this many characters some chat apps and browsers start truncating links. */
export const LONG_LINK_THRESHOLD = 8_000;

export function encodeShareHash({ diagram, path, step }: ShareState): string {
  const payload = JSON.stringify({ v: 1, d: diagram, p: path, s: step });
  return `#${SHARE_HASH_KEY}=${LZString.compressToEncodedURIComponent(payload)}`;
}

/**
 * Build a viewer URL. `base` is the viewer origin (`http://localhost:3000`)
 * or a full viewer path (`https://example.com/v`); any existing hash is dropped.
 */
export function buildShareUrl(state: ShareState, base: string): string {
  const clean = base.split("#")[0]!.replace(/\/+$/, "");
  const viewer = /\/v$/.test(new URL(clean).pathname) ? clean : `${clean}/v`;
  return `${viewer}${encodeShareHash(state)}`;
}

export type DecodeShareResult =
  | { ok: true; state: ShareState; /** Safe fixes applied, e.g. dangling edge references removed. */ fixes: string[] }
  | { ok: false; error: string }
  | null;

/**
 * Decode a location hash. Returns null when it carries no diagram, and a
 * readable error when it is corrupt or fails validation even after safe repairs.
 * Links are untrusted input, so everything goes through the schema.
 */
export function decodeShareHash(hash: string): DecodeShareResult {
  const keys = ACCEPTED_KEYS.join("|");
  const raw = new RegExp(`(?:^#?|&)(?:${keys})=([^&]+)`).exec(hash)?.[1];
  if (!raw) return null;

  const json = LZString.decompressFromEncodedURIComponent(raw);
  if (!json) return { ok: false, error: "This link is incomplete or corrupted. It may have been cut off when it was shared." };

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(json);
  } catch {
    return { ok: false, error: "This link does not contain valid diagram data." };
  }

  const envelope = (parsedJson ?? {}) as { d?: unknown; p?: unknown; s?: unknown };
  const parsed = repairDiagram(envelope.d);
  if (!parsed.success) {
    const first = parsed.issues.slice(0, 3).map((i) => `${i.path}: ${i.message}`).join("; ");
    return { ok: false, error: `The shared diagram failed validation (${first}).` };
  }

  const path = Array.isArray(envelope.p) ? envelope.p.filter((x): x is string => typeof x === "string") : [];
  const step = typeof envelope.s === "number" && Number.isInteger(envelope.s) ? envelope.s : -1;
  return { ok: true, state: { diagram: parsed.data, path, step }, fixes: parsed.fixes };
}
