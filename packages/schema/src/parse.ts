import { z } from "zod";
import { type Diagram, DiagramSchema } from "./diagram.js";

export type ParseDiagramResult =
  | { success: true; data: Diagram }
  | { success: false; issues: DiagramIssue[]; message: string };

export interface DiagramIssue {
  /** Dotted path, e.g. 'nodes.2.subDiagram.edges.0.target'. */
  path: string;
  message: string;
}

/**
 * Validate unknown input (LLM output, a pasted file, a URL fetch). Returns
 * flat, human-readable issues so the MCP server can hand them straight back
 * to the model for a retry.
 */
export function parseDiagram(input: unknown): ParseDiagramResult {
  const result = DiagramSchema.safeParse(input);
  if (result.success) return { success: true, data: result.data };
  const issues = result.error.issues.map((issue) => ({
    path: issue.path.map(String).join(".") || "(root)",
    message: issue.message,
  }));
  return { success: false, issues, message: z.prettifyError(result.error) };
}

/** JSON Schema (draft 2020-12) for the document, for LLM structured output and editor tooling. */
export function diagramJsonSchema(): z.core.JSONSchema.BaseSchema {
  return z.toJSONSchema(DiagramSchema, { target: "draft-2020-12", io: "input" });
}
