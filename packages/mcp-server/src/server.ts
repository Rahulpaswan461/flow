import { diagramJsonSchema, lintDiagram, repairDiagram } from "@flow-diagram/schema";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, type CallToolResult, ListToolsRequestSchema, type Tool } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { loadConfig, type ServerConfig } from "./config.js";
import { createExplanation, OutputShape, summarise, TOOL_DESCRIPTION, TOOL_NAME } from "./tool.js";
import { VERSION } from "./version.js";

/**
 * The tool is wired with low-level handlers rather than `registerTool`, because
 * `registerTool` rejects any input that fails the strict schema before our code
 * runs. We advertise the exact strict JSON Schema, but on a call we first apply
 * `repairDiagram`'s safe fixes (dangling edge/step references, step numbering,
 * stray keys) so a near-miss from the model still produces a diagram. Only
 * problems that can't be fixed safely go back to the model as errors.
 */
export function createServer(config: ServerConfig = loadConfig()): McpServer {
  const mcp = new McpServer(
    { name: "explainer-mcp", version: VERSION },
    {
      capabilities: { tools: { listChanged: false } },
      instructions:
        "Use create_visual_explanation whenever a visual, step-by-step explanation of code, architecture or a concept would help the user. Always return the resulting link to the user.",
    },
  );

  const tool: Tool = {
    name: TOOL_NAME,
    title: "Create visual explanation",
    description: TOOL_DESCRIPTION,
    inputSchema: diagramJsonSchema() as Tool["inputSchema"],
    outputSchema: z.toJSONSchema(z.object(OutputShape), { target: "draft-2020-12" }) as Tool["outputSchema"],
    annotations: {
      title: "Create visual explanation",
      readOnlyHint: true, // builds a link; touches no files or services
      idempotentHint: true,
      openWorldHint: false,
    },
  };

  mcp.server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: [tool] }));

  mcp.server.setRequestHandler(CallToolRequestSchema, (request): CallToolResult => {
    if (request.params.name !== TOOL_NAME) {
      return { isError: true, content: [{ type: "text", text: `Unknown tool "${request.params.name}". Available: ${TOOL_NAME}.` }] };
    }
    const repaired = repairDiagram(request.params.arguments ?? {});
    if (!repaired.success) {
      const list = repaired.issues.map((i) => `- ${i.path}: ${i.message}`).join("\n");
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `The diagram is invalid. Fix these ${repaired.issues.length} problem(s) and call ${TOOL_NAME} again:\n${list}`,
          },
        ],
      };
    }
    const result = createExplanation(repaired.data, config.baseUrl);
    const quality = lintDiagram(repaired.data);
    return {
      content: [{ type: "text", text: summarise(result, { local: config.local, fixes: repaired.fixes, quality }) }],
      structuredContent: { ...result, fixes: repaired.fixes, quality },
    };
  });

  return mcp;
}

/** Serve over stdio. stdout belongs to the protocol, so logs go to stderr. */
export async function startStdioServer(): Promise<void> {
  const config = loadConfig();
  const server = createServer(config);
  await server.connect(new StdioServerTransport());
  console.error(`explainer-mcp ${VERSION} ready on stdio · viewer: ${config.baseUrl}`);
}
