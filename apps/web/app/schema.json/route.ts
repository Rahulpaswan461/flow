import { diagramJsonSchema } from "@flow-diagram/schema";

export const dynamic = "force-static";

/** The diagram JSON Schema, for editors (`"$schema": "/schema.json"`) and other tools. */
export function GET() {
  return Response.json(diagramJsonSchema(), {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
