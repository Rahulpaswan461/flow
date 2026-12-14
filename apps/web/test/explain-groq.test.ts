import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "../app/api/explain/route";
import { twoSumDiagram } from "../data/two-sum";
import { GROQ_URL, resetTrialUsage } from "../lib/explain/groq";

const post = (headers: Record<string, string> = {}) =>
  POST(
    new Request("http://x/api/explain", {
      method: "POST",
      body: JSON.stringify({
        source: "topic",
        input: "Two sum",
        audience: "developer",
      }),
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "1.2.3.4",
        ...headers,
      },
    }),
  );

async function lastEvent(res: Response) {
  return (await res.text())
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l))
    .at(-1);
}

function groqReply(content: string, finish = "stop") {
  return Response.json({
    choices: [{ message: { content }, finish_reason: finish }],
  });
}

describe("/api/explain free trial on Groq", () => {
  const env = { ...process.env };
  beforeEach(() => {
    process.env.GROQ_API_KEY = "gsk_test";
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.FREE_TRIAL_DAILY_LIMIT;
    delete process.env.GROQ_MODEL;
    resetTrialUsage();
  });
  afterEach(() => {
    process.env = { ...env };
    vi.unstubAllGlobals();
  });

  it("tells the page a free trial is on", async () => {
    expect(await GET().json()).toMatchObject({
      serverKey: true,
      freeTrial: true,
      provider: "groq",
      model: "openai/gpt-oss-120b",
      dailyLimit: 20,
    });
  });

  it("generates with the server's Groq key when the visitor has no key", async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      groqReply(JSON.stringify(twoSumDiagram)),
    );
    vi.stubGlobal("fetch", fetchMock);
    const done = await lastEvent(await post());
    expect(done).toMatchObject({ type: "done", quality: [] });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(GROQ_URL);
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer gsk_test",
    );
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({
      model: "openai/gpt-oss-120b",
      response_format: { type: "json_object" },
      reasoning_effort: "medium",
    });
    expect(body.messages[0].role).toBe("system");
  });

  it("asks Groq to fix a broken reply, keeping the conversation", async () => {
    const replies = [
      groqReply("not json"),
      groqReply(JSON.stringify(twoSumDiagram)),
    ];
    const fetchMock = vi.fn(
      async (_url: string, _init: RequestInit) => replies.shift()!,
    );
    vi.stubGlobal("fetch", fetchMock);
    const done = await lastEvent(await post());
    expect(done.type).toBe("done");
    const second = JSON.parse(fetchMock.mock.calls[1]![1].body as string);
    expect(second.messages.map((m: { role: string }) => m.role)).toEqual([
      "system",
      "user",
      "assistant",
      "user",
    ]);
    expect(second.messages[2].content).toBe("not json");
  });

  it("hands JSON-mode validation failures to the repair loop", async () => {
    const replies = [
      Response.json(
        {
          error: {
            code: "json_validate_failed",
            message: "bad",
            failed_generation: JSON.stringify(twoSumDiagram),
          },
        },
        { status: 400 },
      ),
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => replies.shift()!),
    );
    expect((await lastEvent(await post())).type).toBe("done");
  });

  it("uses the visitor's own Anthropic key instead of the trial when given", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    // The Anthropic SDK isn't mocked here, so just check Groq was never called.
    await post({ "x-anthropic-key": "sk-ant-x" }).then((r) => r.text());
    expect(
      fetchMock.mock.calls.some(([u]) => String(u).includes("groq.com")),
    ).toBe(false);
  });

  it("limits free walkthroughs per visitor per day", async () => {
    process.env.FREE_TRIAL_DAILY_LIMIT = "1";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => groqReply(JSON.stringify(twoSumDiagram))),
    );
    expect((await lastEvent(await post())).type).toBe("done");
    const res = await post();
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ code: "TRIAL_LIMIT" });
    // A different visitor still gets one.
    expect(
      (await lastEvent(await post({ "x-forwarded-for": "5.6.7.8" }))).type,
    ).toBe("done");
  });

  it("explains a busy trial without blaming the visitor's key", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ error: { message: "rate" } }, { status: 429 }),
      ),
    );
    expect(await lastEvent(await post())).toMatchObject({
      type: "error",
      code: "TRIAL_BUSY",
    });
  });
});

describe("/api/explain with the visitor's own Groq key", () => {
  afterEach(() => {
    delete process.env.GROQ_API_KEY;
    delete process.env.FREE_TRIAL_DAILY_LIMIT;
    vi.unstubAllGlobals();
    resetTrialUsage();
  });

  it("uses the visitor's key with no daily limit", async () => {
    process.env.FREE_TRIAL_DAILY_LIMIT = "1";
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      groqReply(JSON.stringify(twoSumDiagram)),
    );
    vi.stubGlobal("fetch", fetchMock);
    for (let i = 0; i < 2; i++)
      expect(
        (await lastEvent(await post({ "x-groq-key": "gsk_mine" }))).type,
      ).toBe("done");
    expect(
      (fetchMock.mock.calls[0]![1].headers as Record<string, string>)
        .Authorization,
    ).toBe("Bearer gsk_mine");
  });

  it("tells the visitor when their own key is rejected", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ error: { message: "bad key" } }, { status: 401 }),
      ),
    );
    expect(
      await lastEvent(await post({ "x-groq-key": "gsk_bad" })),
    ).toMatchObject({ type: "error", code: "BAD_KEY" });
  });
});
