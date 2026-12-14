import { defineConfig } from "tsup";

export default defineConfig({
  entry: { cli: "src/cli.ts", server: "src/server.ts" },
  format: "esm",
  target: "node20",
  platform: "node",
  clean: true,
  // The workspace schema is inlined so `npx explainer-mcp` needs nothing unpublished.
  noExternal: ["@flow-diagram/schema"],
});
