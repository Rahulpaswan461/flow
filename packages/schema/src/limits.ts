/**
 * Hard limits shared by the schema, the MCP server (to brief the LLM) and the
 * viewer (to size layouts). Changing one is a schema-version change.
 */
export const LIMITS = {
  /** Progressive disclosure: never more than this many nodes on one level. */
  maxNodesPerLevel: 8,
  /** Edges per level. 8 nodes fully connected one way is 28. */
  maxEdgesPerLevel: 28,
  /** Playback steps per level. */
  maxStepsPerLevel: 40,
  /** How deep `subDiagram` drill-down may nest (top level = depth 1). */
  maxDepth: 4,

  idLength: 64,
  titleLength: 120,
  summaryLength: 600,
  labelLength: 60,
  descriptionLength: 280,
  narrationLength: 1200,
  snippetLength: 8000,
  notesLength: 8000,
  formulasPerNode: 8,
  sampleInputLength: 200,
  checkpointOptions: 4,
} as const;

export const SCHEMA_VERSION = "1.1" as const;
/** Versions the parser accepts. 1.1 only adds optional fields, so 1.0 documents stay valid. */
export const SUPPORTED_SCHEMA_VERSIONS = ["1.0", "1.1"] as const;
export type SchemaVersion = (typeof SUPPORTED_SCHEMA_VERSIONS)[number];
