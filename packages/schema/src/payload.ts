import { z } from "zod";
import { LIMITS } from "./limits.js";
import { text } from "./primitives.js";

/** Inclusive 1-based line range in a source file. */
export const LineRangeSchema = z
  .strictObject({
    start: z.int().min(1),
    end: z.int().min(1),
  })
  .refine((r) => r.end >= r.start, {
    message: "lineNumbers.end must be >= lineNumbers.start.",
    path: ["end"],
  });
export type LineRange = z.infer<typeof LineRangeSchema>;

/**
 * A node that *is* a piece of code. `snippet` is the source to show; `file`,
 * `lineNumbers` and `sourceUrl` tie it back to where it came from so the
 * viewer can link out to the repo.
 */
export const CodePayloadSchema = z
  .strictObject({
    kind: z.literal("code"),
    /** Shiki / highlight.js language id, e.g. 'typescript', 'python', 'c++'. */
    language: z
      .string()
      .min(1)
      .max(32)
      .regex(/^[a-z0-9+#._-]+$/, "Use a lower-case language id such as 'typescript'."),
    snippet: z
      .string()
      .min(1)
      .max(LIMITS.snippetLength)
      .describe("The exact source lines, copied verbatim (no ellipses inside). Keep it under ~40 lines; focus on what this node explains."),
    /** Repo-relative path, e.g. 'src/hooks/useAuth.ts'. */
    file: z.string().min(1).max(512).optional().describe("Repo-relative path, e.g. 'src/hooks/useAuth.ts'."),
    lineNumbers: LineRangeSchema.optional().describe("1-based inclusive range of `snippet` in `file`, so line numbers match the repo."),
    /** Absolute lines inside `lineNumbers` to emphasise. */
    highlightLines: z.array(z.int().min(1)).max(200).optional().describe("Absolute line numbers (inside lineNumbers) to emphasise."),
    /** Permalink to the code, e.g. a GitHub blob URL with #L10-L24. */
    sourceUrl: z.url({ protocol: /^https?$/ }).optional().describe("Permalink to the code, e.g. a GitHub blob URL with #L10-L24."),
  })
  .superRefine((p, ctx) => {
    if (!p.highlightLines || !p.lineNumbers) return;
    const { start, end } = p.lineNumbers;
    p.highlightLines.forEach((line, i) => {
      if (line < start || line > end) {
        ctx.addIssue({
          code: "custom",
          message: `Highlighted line ${line} is outside lineNumbers ${start}-${end}.`,
          path: ["highlightLines", i],
        });
      }
    });
  });
export type CodePayload = z.infer<typeof CodePayloadSchema>;

/** A LaTeX formula, rendered with KaTeX in the viewer. */
export const FormulaSchema = z.strictObject({
  tex: text(1000),
  label: text(LIMITS.labelLength).optional(),
});
export type Formula = z.infer<typeof FormulaSchema>;

/**
 * A node that is an idea rather than code: prose notes (GitHub-flavoured
 * Markdown, inline `$...$` math allowed) plus optional display formulas.
 */
export const MarkdownPayloadSchema = z.strictObject({
  kind: z.literal("markdown"),
  notes: text(LIMITS.notesLength).describe("GitHub-flavoured Markdown. Inline math with $...$. Short paragraphs, lists or a small table."),
  formulas: z.array(FormulaSchema).max(LIMITS.formulasPerNode).optional().describe("Display equations in LaTeX (no surrounding $)."),
});
export type MarkdownPayload = z.infer<typeof MarkdownPayloadSchema>;

/** Polymorphic node body, discriminated on `kind`. */
export const NodePayloadSchema = z.discriminatedUnion("kind", [
  CodePayloadSchema,
  MarkdownPayloadSchema,
]);
export type NodePayload = z.infer<typeof NodePayloadSchema>;
export type NodePayloadKind = NodePayload["kind"];
