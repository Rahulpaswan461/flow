import { z } from "zod";
import { LIMITS, SCHEMA_VERSION, type SchemaVersion, SUPPORTED_SCHEMA_VERSIONS } from "./limits.js";
import { NodePayloadSchema } from "./payload.js";
import { IdSchema, JsonValueSchema, SlugSchema, text } from "./primitives.js";

/* -------------------------------------------------------------------------- */
/*  Enums                                                                     */
/* -------------------------------------------------------------------------- */

export const DIAGRAM_TYPES = ["flowchart", "sequence", "architecture", "concept"] as const;
export const DiagramTypeSchema = z.enum(DIAGRAM_TYPES);
export type DiagramType = z.infer<typeof DiagramTypeSchema>;

/**
 * Semantic role of a node. Drives the viewer's shape and icon; it says nothing
 * about the payload, so a `service` can still carry a `code` payload.
 */
export const NODE_TYPES = [
  "start",
  "end",
  "process",
  "decision",
  "data",
  "actor",
  "service",
  "storage",
  "external",
  "concept",
] as const;
export const NodeTypeSchema = z.enum(NODE_TYPES);
export type NodeType = z.infer<typeof NodeTypeSchema>;

/** What travels along an edge. Drives stroke style and animation in the viewer. */
export const DATA_FLOW_TYPES = [
  "control", // execution order / "then"
  "data", // a value is passed
  "request", // call out (sync)
  "response", // reply to a request
  "event", // fire-and-forget / pub-sub
  "dependency", // imports, depends on, requires
  "inheritance", // extends / is-a
  "association", // loosely related (concept maps)
] as const;
export const DataFlowTypeSchema = z.enum(DATA_FLOW_TYPES);
export type DataFlowType = z.infer<typeof DataFlowTypeSchema>;

/* -------------------------------------------------------------------------- */
/*  Metadata, edges, steps (non-recursive)                                    */
/* -------------------------------------------------------------------------- */

export const DiagramMetaSchema = z.strictObject({
  title: text(LIMITS.titleLength).describe("Plain-language question or topic, e.g. 'How React re-renders after setState'."),
  summary: text(LIMITS.summaryLength).describe("2-3 sentence answer a newcomer can read before playing the steps."),
  domainTag: SlugSchema.describe("Lower-case kebab-case domain slug, e.g. 'react', 'kubernetes', 'thermodynamics'."),
  diagramType: DiagramTypeSchema.describe(
    "flowchart = control flow / algorithm; sequence = messages between actors over time; architecture = components and how they talk; concept = ideas and how they relate.",
  ),
  sampleInput: text(LIMITS.sampleInputLength)
    .optional()
    .describe("For algorithms and code: the small concrete input the steps trace, e.g. 'nums = [2, 7, 11, 15], target = 9'. Shown as a chip above the diagram."),
});
export type DiagramMeta = z.infer<typeof DiagramMetaSchema>;

export const DiagramEdgeSchema = z.strictObject({
  id: IdSchema,
  source: IdSchema.describe("Id of an existing node on the same level."),
  target: IdSchema.describe("Id of an existing node on the same level."),
  label: text(LIMITS.labelLength).optional().describe("2-4 words naming what moves along the edge, e.g. 'JWT', 'calls', 'on success'."),
  /** Viewer animates the dash when true. Treat `undefined` as false. */
  animated: z.boolean().optional().describe("Animate when idle. Use sparingly for the main 'happy path'."),
  dataFlowType: DataFlowTypeSchema.describe(
    "control = execution order; data = a value is passed; request/response = a call and its reply; event = async/pub-sub; dependency = imports or requires; inheritance = is-a; association = loosely related.",
  ),
});
export type DiagramEdge = z.infer<typeof DiagramEdgeSchema>;

/**
 * A "predict what happens next" question shown before the step plays. The
 * learner answers, then the step reveals whether they were right.
 */
export const CheckpointSchema = z
  .strictObject({
    question: text(LIMITS.descriptionLength).describe("Asked BEFORE this step plays, e.g. 'nums[1] = 7. Is 9 - 7 already in the map?'"),
    options: z.array(text(LIMITS.labelLength * 2)).min(2).max(LIMITS.checkpointOptions).describe("2-4 short answers."),
    answerIndex: z.int().min(0).describe("0-based index of the correct option."),
    explanation: text(LIMITS.descriptionLength).optional().describe("One sentence on why that answer is right."),
  })
  .refine((c) => c.answerIndex < c.options.length, { message: "answerIndex must point at one of the options.", path: ["answerIndex"] });
export type Checkpoint = z.infer<typeof CheckpointSchema>;

export const DiagramStepSchema = z.strictObject({
  /** 1-based and contiguous: 1, 2, 3, ... */
  stepNumber: z.int().min(1).describe("1, 2, 3, ... with no gaps, in the order things actually happen."),
  title: text(LIMITS.labelLength).optional().describe("2-4 word step name shown on the timeline, e.g. 'Verify token'."),
  activeNodeIds: z.array(IdSchema).max(LIMITS.maxNodesPerLevel).describe("Ids of nodes (on this level) that are involved in this step. The camera focuses on them."),
  activeEdgeIds: z.array(IdSchema).max(LIMITS.maxEdgesPerLevel).describe("Ids of edges (on this level) that fire in this step. They animate."),
  narration: text(LIMITS.narrationLength).describe("1-3 sentences, spoken-tutor tone: what happens now and why it matters."),
  /**
   * Snapshot of program/system state at this step, shown as a variable
   * inspector, e.g. `{ "count": 1, "queue": ["a", "b"] }`.
   */
  stateSnapshot: z
    .record(z.string().min(1).max(LIMITS.idLength), JsonValueSchema)
    .optional()
    .describe("Variables or system metrics after this step, e.g. { \"left\": 0, \"right\": 3, \"status\": \"Match found\" }. Give every step one and keep the same keys across steps so changes stand out."),
  checkpoint: CheckpointSchema.optional().describe("Optional 'predict the next step' question for quiz mode. Add one to 2-3 steps where a guess teaches something."),
});
export type DiagramStep = z.infer<typeof DiagramStepSchema>;

/* -------------------------------------------------------------------------- */
/*  Nodes and levels (recursive via subDiagram)                               */
/* -------------------------------------------------------------------------- */

const DiagramNodeBaseSchema = z.strictObject({
  id: IdSchema,
  label: text(LIMITS.labelLength).describe("Short title, 1-4 words, e.g. 'Auth middleware'."),
  description: text(LIMITS.descriptionLength).optional().describe("One sentence on this node's role. Wrap identifiers in backticks."),
  nodeType: NodeTypeSchema.optional().describe("Semantic role; sets the icon and shape."),
  payload: NodePayloadSchema.optional().describe(
    "Detail shown when the node is opened. Use kind 'code' for real source (repos, functions, files) with language, file and lineNumbers; use kind 'markdown' for conceptual explanations, with optional LaTeX formulas.",
  ),
});

/** One box in the diagram. `subDiagram` is the drill-down view behind it. */
export interface DiagramNode extends z.infer<typeof DiagramNodeBaseSchema> {
  subDiagram?: DiagramLevel | undefined;
}

const DiagramLevelBaseSchema = z.strictObject({
  meta: DiagramMetaSchema,
  edges: z
    .array(DiagramEdgeSchema)
    .max(LIMITS.maxEdgesPerLevel)
    .describe("Connections between nodes on this level. source/target must be node ids on the same level."),
  steps: z
    .array(DiagramStepSchema)
    .max(LIMITS.maxStepsPerLevel)
    .describe(
      "Walkthrough in real execution/causal order, 4-8 steps per level. Each step highlights the nodes and edges involved and narrates what happens.",
    ),
});

/**
 * One self-contained level: metadata, at most 8 nodes, their edges and the
 * playback steps for this level. A node's `subDiagram` is another level with
 * its own id namespace.
 */
export interface DiagramLevel extends z.infer<typeof DiagramLevelBaseSchema> {
  nodes: DiagramNode[];
}

export const DiagramNodeSchema: z.ZodType<DiagramNode> = DiagramNodeBaseSchema.extend({
  subDiagram: z
    .lazy(() => DiagramLevelSchema)
    .optional()
    .describe(
      "Drill-down view of this node's internals: a full level with its own meta, 2-8 nodes, edges and steps, and its own id namespace. Use it instead of adding more top-level nodes.",
    ),
});

/** Checks every rule that Zod's shape alone can't express, for one level. */
function checkLevelReferences(level: DiagramLevel, ctx: z.RefinementCtx): void {
  const nodeIds = new Set<string>();
  level.nodes.forEach((node, i) => {
    if (nodeIds.has(node.id)) {
      ctx.addIssue({ code: "custom", message: `Duplicate node id '${node.id}'.`, path: ["nodes", i, "id"] });
    }
    nodeIds.add(node.id);
  });

  const edgeIds = new Set<string>();
  level.edges.forEach((edge, i) => {
    if (edgeIds.has(edge.id)) {
      ctx.addIssue({ code: "custom", message: `Duplicate edge id '${edge.id}'.`, path: ["edges", i, "id"] });
    }
    if (nodeIds.has(edge.id)) {
      ctx.addIssue({
        code: "custom",
        message: `Edge id '${edge.id}' collides with a node id.`,
        path: ["edges", i, "id"],
      });
    }
    edgeIds.add(edge.id);
    for (const end of ["source", "target"] as const) {
      if (!nodeIds.has(edge[end])) {
        ctx.addIssue({
          code: "custom",
          message: `Edge '${edge.id}' ${end} '${edge[end]}' is not a node on this level.`,
          path: ["edges", i, end],
        });
      }
    }
  });

  level.steps.forEach((step, i) => {
    const expected = i + 1;
    if (step.stepNumber !== expected) {
      ctx.addIssue({
        code: "custom",
        message: `Steps must be numbered 1..n in order; expected ${expected}, got ${step.stepNumber}.`,
        path: ["steps", i, "stepNumber"],
      });
    }
    const checkRefs = (ids: string[], known: Set<string>, field: "activeNodeIds" | "activeEdgeIds") => {
      const seen = new Set<string>();
      ids.forEach((id, j) => {
        if (!known.has(id)) {
          ctx.addIssue({
            code: "custom",
            message: `Step ${expected} references unknown ${field === "activeNodeIds" ? "node" : "edge"} '${id}'.`,
            path: ["steps", i, field, j],
          });
        } else if (seen.has(id)) {
          ctx.addIssue({
            code: "custom",
            message: `Step ${expected} lists '${id}' twice.`,
            path: ["steps", i, field, j],
          });
        }
        seen.add(id);
      });
    };
    checkRefs(step.activeNodeIds, nodeIds, "activeNodeIds");
    checkRefs(step.activeEdgeIds, edgeIds, "activeEdgeIds");
  });
}

/** A single level, validated with its own references. Used for `subDiagram`. */
const nodesSchema = z
  .array(DiagramNodeSchema)
  .min(1)
  .max(LIMITS.maxNodesPerLevel)
  .describe(
    "4-7 nodes is ideal (hard max 8). Each node is one meaningful chunk. Put finer detail in a node's subDiagram rather than adding nodes.",
  );

export const DiagramLevelSchema: z.ZodType<DiagramLevel> = DiagramLevelBaseSchema.extend({
  nodes: nodesSchema,
}).superRefine(checkLevelReferences);

/* -------------------------------------------------------------------------- */
/*  Root document                                                             */
/* -------------------------------------------------------------------------- */

/** Depth of a level, counting itself as 1. */
export function levelDepth(level: DiagramLevel): number {
  let deepest = 0;
  for (const node of level.nodes) {
    if (node.subDiagram) deepest = Math.max(deepest, levelDepth(node.subDiagram));
  }
  return 1 + deepest;
}

export interface Diagram extends DiagramLevel {
  schemaVersion: SchemaVersion;
}

/**
 * The document the MCP server emits and the viewer renders. Same shape as a
 * level, plus a version, plus a nesting-depth cap across the whole tree.
 */
export const DiagramSchema: z.ZodType<Diagram> = DiagramLevelBaseSchema.extend({
  schemaVersion: z.enum(SUPPORTED_SCHEMA_VERSIONS).describe(`Use "${SCHEMA_VERSION}".`),
  nodes: nodesSchema,
})
  .superRefine(checkLevelReferences)
  .superRefine((diagram, ctx) => {
    const depth = levelDepth(diagram);
    if (depth > LIMITS.maxDepth) {
      ctx.addIssue({
        code: "custom",
        message: `subDiagram nesting is ${depth} levels deep; the maximum is ${LIMITS.maxDepth}.`,
        path: ["nodes"],
      });
    }
  });
