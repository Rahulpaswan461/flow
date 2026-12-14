import type { Diagram } from "@flow-diagram/schema";

// One codec for the MCP server and the viewer: `<origin>/v#data=<lz-string>`.
export {
  buildShareUrl,
  decodeShareHash,
  encodeShareHash,
  LONG_LINK_THRESHOLD,
  type DecodeShareResult,
  type ShareState,
} from "@flow-diagram/schema/share";

export function downloadJson(diagram: Diagram): void {
  const blob = new Blob([JSON.stringify(diagram, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slugify(diagram.meta.title)}.diagram.json`;
  a.click();
  URL.revokeObjectURL(url);
}

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "diagram";
