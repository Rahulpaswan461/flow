import { describe, expect, it, vi } from "vitest";
import { twoSumDiagram } from "../data/two-sum";

// Each call to messages.stream returns the next scripted reply.
const replies: string[] = [];
const calls: unknown[] = [];
vi.mock("@anthropic-ai/sdk", () => {
  class Anthropic {
    beta = {
      messages: {
        stream: (params: unknown) => {
          calls.push(structuredClone(params));
          const text = replies.shift() ?? "";
          return {
            on: () => undefined,
            finalMessage: async () => ({ stop_reason: "end_turn", content: [{ type: "text", text }] }),
          };
        },
      },
    };
    static APIError = class extends Error {};
    static AuthenticationError = class extends Error {};
    static PermissionDeniedError = class extends Error {};
    static RateLimitError = class extends Error {};
  }
  return { default: Anthropic };
});

const { POST } = await import("../app/api/explain/route");

async function run() {
  const res = await POST(
    new Request("http://x/api/explain", {
      method: "POST",
      body: JSON.stringify({ source: "topic", input: "Two sum", audience: "developer" }),
      headers: { "Content-Type": "application/json", "x-anthropic-key": "k" },
    }),
  );
  const lines = (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
  return lines.at(-1);
}

describe("/api/explain quality retry", () => {
  it("ships a clean diagram on the first try", async () => {
    replies.splice(0, replies.length, JSON.stringify(twoSumDiagram));
    calls.length = 0;
    const done = await run();
    expect(done).toMatchObject({ type: "done", quality: [] });
    expect(calls).toHaveLength(1);
  });

  it("asks once for pedagogy fixes, then keeps the better version", async () => {
    const sloppy = structuredClone(twoSumDiagram);
    delete sloppy.edges[0]!.label;
    replies.splice(0, replies.length, JSON.stringify(sloppy), JSON.stringify(twoSumDiagram));
    calls.length = 0;
    const done = await run();
    expect(calls).toHaveLength(2);
    const second = calls[1] as { messages: { content: unknown }[] };
    expect(JSON.stringify(second.messages.at(-1))).toMatch(/has no label/);
    expect(done).toMatchObject({ type: "done", quality: [] });
  });

  it("falls back to the first valid diagram if the retry breaks", async () => {
    const sloppy = structuredClone(twoSumDiagram);
    delete sloppy.edges[0]!.label;
    replies.splice(0, replies.length, JSON.stringify(sloppy), "not json");
    calls.length = 0;
    const done = await run();
    expect(done.type).toBe("done");
    expect(done.quality.map((q: { rule: string }) => q.rule)).toEqual(["edge-label"]);
  });
});
