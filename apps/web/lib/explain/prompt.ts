import { detectInputKind, diagramJsonSchema, type InputKind, LIMITS as SCHEMA_LIMITS, pedagogyRules, type QualityNote } from "@flow-diagram/schema";
import type { Audience, Source } from "./types";

const AUDIENCE_HINT: Record<Audience, string> = {
  beginner:
    "The reader is new to this. Avoid jargon or define it in passing, use everyday analogies, and keep each narration to 1-2 short sentences.",
  developer: "The reader is a working developer. Be precise and concrete, name real functions and data, and skip basics they already know.",
  expert: "The reader is an expert. Be dense and exact, call out edge cases, trade-offs and invariants, and don't over-explain.",
};

/** Stable system prompt (kept identical across requests so it can be cached). */
export function systemPrompt(): string {
  return `You are a Staff Software Engineer and visual educator. You turn code, repositories and ideas into interactive, step-by-step visual explanations. A viewer renders your JSON as a node diagram the learner plays through one step at a time, like a teacher at a whiteboard, with a live state panel and optional "predict the next step" questions.

Reply with ONE JSON object that matches the schema below and nothing else: no prose, no Markdown fences.

Find the story first: what happens, in what order, and why? Then build it.

${pedagogyRules()}

Field notes: meta.title is short and specific; meta.summary says in 1-2 sentences what the learner will understand by the end. Copy real code verbatim (never invent it), with repo-relative file paths and lineNumbers matching the source when known. Pick the dataFlowType that fits each edge (request/response for calls, data for values, control for "then", event for async). Hard caps: ${SCHEMA_LIMITS.maxNodesPerLevel} nodes per level, ${SCHEMA_LIMITS.maxDepth} levels of nesting.

JSON Schema:
${JSON.stringify(diagramJsonSchema())}`;
}

const KIND_NUDGE: Record<InputKind, string> = {
  algorithm: "This looks like an algorithm: follow recipe A, choose a small sample input, set meta.sampleInput and trace its real values in every stateSnapshot.",
  code: "This looks like application code: follow recipe A for its main phases (use recipe B instead if it is really a set of services talking to each other).",
  architecture: "This looks like a system or codebase: follow recipe B and drill into 1-2 key nodes with a subDiagram.",
  concept: "This looks like a general concept: follow recipe C, with markdown payloads, bold key terms and a real-world analogy.",
};

export function userPrompt(opts: {
  source: Source;
  material: string;
  focus?: string | undefined;
  audience: Audience;
  sourceUrl?: string | undefined;
}): string {
  const what =
    opts.source === "topic"
      ? `Explain this topic:\n<topic>\n${opts.material}\n</topic>`
      : opts.source === "code"
        ? `Explain this code. Work out the language and what it does, then walk through how it runs.\n<code>\n${opts.material}\n</code>`
        : `Explain this GitHub repository: what it is for, its main parts, and how a typical request or run flows through them. Use real snippets from the files below in code payloads, with their repo-relative paths.${opts.sourceUrl ? ` Set sourceUrl on code payloads to the file's GitHub URL when you know it (base: ${opts.sourceUrl}).` : ""}\n<repository>\n${opts.material}\n</repository>`;
  const kind = detectInputKind(opts.material, opts.source);
  return [what, KIND_NUDGE[kind], opts.focus ? `Focus on this question: ${opts.focus}` : "", AUDIENCE_HINT[opts.audience]]
    .filter(Boolean)
    .join("\n\n");
}

export function fixPrompt(issues: { path: string; message: string }[], quality: QualityNote[] = []): string {
  const parts: string[] = [];
  if (issues.length) {
    parts.push(
      `That JSON doesn't match the schema yet. Fix these problems:\n${issues
        .slice(0, 30)
        .map((i) => `- ${i.path}: ${i.message}`)
        .join("\n")}`,
    );
  }
  if (quality.length) {
    parts.push(
      `${issues.length ? "Also improve" : "It's valid, but it breaks some of the visual pedagogy rules. Improve"} these:\n${quality
        .slice(0, 20)
        .map((q) => `- ${q.path}: ${q.message}`)
        .join("\n")}`,
    );
  }
  parts.push("Reply with the complete corrected JSON object only.");
  return parts.join("\n\n");
}

/** Pull the JSON object out of a reply, tolerating stray fences or prose. */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new SyntaxError("The reply contained no JSON object.");
  return JSON.parse(text.slice(start, end + 1));
}
