import { type Diagram, levelDepth, pedagogyRules, type QualityNote } from "@flow-diagram/schema";
import { buildShareUrl, LONG_LINK_THRESHOLD } from "@flow-diagram/schema/share";
import { z } from "zod";

export const TOOL_NAME = "create_visual_explanation";

/**
 * The description is the only "prompt" a host LLM sees before deciding to call
 * the tool, so it says when to use it, how to shape a good diagram, and what
 * comes back. Field-level guidance lives in the schema's `.describe()` calls.
 */
export const TOOL_DESCRIPTION = `Turn an explanation into an interactive, step-by-step visual diagram and get back a link the user can open.

USE THIS TOOL whenever the user asks to explain, visualise, diagram, walk through or "help me understand" something with moving parts: a codebase or repo, a function or request flow, a system architecture, a protocol, an algorithm, or a general concept (science, finance, maths). Prefer it over a long text answer or an ASCII/Mermaid diagram.

${pedagogyRules()}

Small reference mistakes (an edge or step pointing at a missing id, step numbers out of order) are auto-fixed and listed in the result. Anything else comes back as an error listing each problem with its path; fix those and call again. Rule breaks that are not errors (e.g. a missing edge label or stateSnapshot) come back as "quality notes": the diagram still renders, but if there are any, fix them and call again once so the learner gets the best version.

RETURNS a viewer URL plus a short summary. Show the URL to the user as a clickable Markdown link and add one sentence on what they will see. The whole diagram is compressed into the link's #fragment, so nothing is uploaded anywhere.`;

export const OutputShape = {
  url: z.string().describe("Viewer link. The diagram is compressed into the #data= fragment."),
  title: z.string(),
  diagramType: z.string(),
  nodeCount: z.number().int().describe("Top-level nodes."),
  totalNodeCount: z.number().int().describe("Nodes across all drill-down levels."),
  stepCount: z.number().int().describe("Top-level walkthrough steps."),
  depth: z.number().int().describe("Drill-down levels, counting the top level."),
  urlLength: z.number().int(),
  fixes: z.array(z.string()).describe("Safe automatic fixes applied before rendering (empty when the input was already valid)."),
  quality: z
    .array(z.object({ rule: z.string(), path: z.string(), message: z.string() }))
    .describe("Visual pedagogy rules the diagram breaks (empty when it follows them all). Fix and call again once if non-empty."),
};
export type ExplanationResult = Omit<{ [K in keyof typeof OutputShape]: z.infer<(typeof OutputShape)[K]> }, "fixes" | "quality">;

function countNodes(level: Diagram | NonNullable<Diagram["nodes"][number]["subDiagram"]>): number {
  return level.nodes.reduce((n, node) => n + 1 + (node.subDiagram ? countNodes(node.subDiagram) : 0), 0);
}

/** Pure core of the tool: diagram in, link and stats out. */
export function createExplanation(diagram: Diagram, baseUrl: string): ExplanationResult {
  const url = buildShareUrl({ diagram, path: [], step: -1 }, baseUrl);
  return {
    url,
    title: diagram.meta.title,
    diagramType: diagram.meta.diagramType,
    nodeCount: diagram.nodes.length,
    totalNodeCount: countNodes(diagram),
    stepCount: diagram.steps.length,
    depth: levelDepth(diagram),
    urlLength: url.length,
  };
}

/** Concise text for the assistant: what was built, the link, and how to present it. */
export function summarise(result: ExplanationResult, opts: { local: boolean; fixes?: string[]; quality?: QualityNote[] }): string {
  const lines = [
    `Created "${result.title}" (${result.diagramType}): ${result.nodeCount} top-level nodes, ${result.totalNodeCount} in total across ${result.depth} level${result.depth === 1 ? "" : "s"}, ${result.stepCount} walkthrough steps.`,
    "",
    `Open it: ${result.url}`,
    "",
    "Give the user this as a clickable Markdown link, e.g. [Open the interactive diagram](URL), and mention they can press Space to play the walkthrough and click nodes with a layers icon to drill down.",
  ];
  if (opts.fixes?.length) {
    const shown = opts.fixes.slice(0, 8).map((f) => `  - ${f}`);
    if (opts.fixes.length > 8) shown.push(`  - …and ${opts.fixes.length - 8} more`);
    lines.push(
      "",
      `Auto-fixed ${opts.fixes.length} problem(s) in the input so it could render. If any of these removed something you meant to show, call the tool again with corrected ids:`,
      ...shown,
    );
  }
  if (opts.quality?.length) {
    const shown = opts.quality.slice(0, 10).map((q) => `  - ${q.path}: ${q.message}`);
    if (opts.quality.length > 10) shown.push(`  - …and ${opts.quality.length - 10} more`);
    lines.push(
      "",
      `Quality notes (${opts.quality.length}): the link works, but the diagram breaks some visual pedagogy rules. Fix these and call the tool once more, then give the user the new link instead:`,
      ...shown,
    );
  }
  if (opts.local) {
    lines.push(
      "This link points at a local viewer, so it only opens on this machine while the viewer is running (`pnpm dev` in the explainer repo). Mention that briefly if the user might share it.",
    );
  }
  if (result.urlLength > LONG_LINK_THRESHOLD) {
    lines.push(
      `The link is ${result.urlLength.toLocaleString("en-US")} characters; some chat apps truncate long links, so suggest opening it directly rather than pasting it into chat.`,
    );
  }
  return lines.join("\n");
}

