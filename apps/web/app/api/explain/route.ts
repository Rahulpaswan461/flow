import Anthropic from "@anthropic-ai/sdk";
import {
  type Diagram,
  lintDiagram,
  type QualityNote,
  repairDiagram,
} from "@flow-diagram/schema";
import { GithubError, loadGithubContext } from "@/lib/explain/github";
import {
  GroqError,
  type GroqMessage,
  groqChat,
  groqModel,
  takeTrialSlot,
  trialLimit,
} from "@/lib/explain/groq";
import {
  extractJson,
  fixPrompt,
  systemPrompt,
  userPrompt,
} from "@/lib/explain/prompt";
import {
  AUDIENCES,
  type ExplainEvent,
  type ExplainRequest,
  LIMITS,
  SOURCES,
} from "@/lib/explain/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const CLAUDE_MODEL = "claude-opus-5-5";
const MAX_ATTEMPTS = 2;

type Provider =
  | { kind: "claude"; apiKey: string }
  | { kind: "groq"; apiKey: string; trial: boolean };

/**
 * Who pays for a request, in order:
 * 1. the visitor's own Groq key (sent per request, never stored; no daily limit),
 * 2. a visitor's own Anthropic key (still accepted by the API, not offered in the page),
 * 3. the server's GROQ_API_KEY (the free trial, limited per visitor per day),
 * 4. the server's ANTHROPIC_API_KEY.
 */
function pickProvider(req: Request): Provider | undefined {
  const ownGroq = req.headers.get("x-groq-key")?.trim();
  if (ownGroq) return { kind: "groq", apiKey: ownGroq, trial: false };
  const own = req.headers.get("x-anthropic-key")?.trim();
  if (own) return { kind: "claude", apiKey: own };
  const groq = process.env.GROQ_API_KEY?.trim();
  if (groq) return { kind: "groq", apiKey: groq, trial: true };
  const claude = process.env.ANTHROPIC_API_KEY?.trim();
  if (claude) return { kind: "claude", apiKey: claude };
  return undefined;
}

/** Tells the page whether the server has its own key, so visitors don't need one. */
export function GET() {
  const freeTrial = Boolean(process.env.GROQ_API_KEY?.trim());
  const serverClaude = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  return Response.json({
    serverKey: freeTrial || serverClaude,
    freeTrial,
    provider: freeTrial ? "groq" : serverClaude ? "claude" : null,
    model: freeTrial ? groqModel() : CLAUDE_MODEL,
    dailyLimit: freeTrial ? trialLimit() : null,
  });
}

function visitorId(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "local"
  );
}

function parseBody(body: unknown): ExplainRequest | string {
  if (!body || typeof body !== "object") return "Expected a JSON body.";
  const b = body as Record<string, unknown>;
  if (!SOURCES.includes(b.source as never)) return "Unknown source.";
  if (typeof b.input !== "string" || !b.input.trim())
    return "Nothing to explain yet.";
  const source = b.source as ExplainRequest["source"];
  const max =
    source === "code" ? LIMITS.code : source === "topic" ? LIMITS.topic : 500;
  if (b.input.length > max)
    return `That's too long (max ${max.toLocaleString()} characters).`;
  const audience = AUDIENCES.includes(b.audience as never)
    ? (b.audience as ExplainRequest["audience"])
    : "developer";
  const focus =
    typeof b.focus === "string" && b.focus.trim()
      ? b.focus.trim().slice(0, LIMITS.focus)
      : undefined;
  return {
    source,
    input: b.input.trim(),
    audience,
    ...(focus ? { focus } : {}),
  };
}

export async function POST(req: Request) {
  const parsed = parseBody(await req.json().catch(() => null));
  if (typeof parsed === "string")
    return Response.json(
      {
        type: "error",
        code: "BAD_INPUT",
        message: parsed,
      } satisfies ExplainEvent,
      { status: 400 },
    );

  const provider = pickProvider(req);
  if (!provider) {
    return Response.json(
      {
        type: "error",
        code: "NO_KEY",
        message: "Add your API key to generate diagrams.",
      } satisfies ExplainEvent,
      { status: 401 },
    );
  }
  if (
    provider.kind === "groq" &&
    provider.trial &&
    !takeTrialSlot(visitorId(req))
  ) {
    return Response.json(
      {
        type: "error",
        code: "TRIAL_LIMIT",
        message: `You've used today's ${trialLimit()} free walkthroughs. Add your own API key to keep going, or come back tomorrow.`,
      } satisfies ExplainEvent,
      { status: 429 },
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: ExplainEvent) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
      try {
        await run(parsed, provider, send, req.signal);
      } catch (err) {
        send(toErrorEvent(err, provider.kind === "groq" && provider.trial));
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

/** One conversation with a model: ask for a diagram, then (maybe) ask it to fix that diagram. */
interface Session {
  ask(
    onChars: (chars: number) => void,
  ): Promise<{ text: string; stop: "ok" | "refusal" | "max_tokens" }>;
  followUp(fix: string): void;
}

function claudeSession(
  apiKey: string,
  first: string,
  signal: AbortSignal,
): Session {
  const client = new Anthropic({ apiKey });
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [
    { role: "user", content: first },
  ];
  let last: Anthropic.Beta.Messages.BetaMessage | undefined;
  return {
    async ask(onChars) {
      const stream = client.beta.messages.stream(
        {
          model: CLAUDE_MODEL,
          max_tokens: 32000,
          thinking: { type: "adaptive" },
          output_config: { effort: "medium" },
          // Re-run on a fallback model if a safety classifier declines.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: [
            {
              type: "text",
              text: systemPrompt(),
              cache_control: { type: "ephemeral" },
            },
          ],
          messages,
        },
        { signal },
      );
      let chars = 0;
      stream.on("text", (delta) => {
        chars += delta.length;
        onChars(chars);
      });
      last = await stream.finalMessage();
      const text = last.content
        .flatMap((b) => (b.type === "text" ? [b.text] : []))
        .join("");
      const stop =
        last.stop_reason === "refusal"
          ? "refusal"
          : last.stop_reason === "max_tokens"
            ? "max_tokens"
            : "ok";
      return { text, stop };
    },
    followUp(fix) {
      // Append the reply unchanged (thinking blocks included) and ask for a corrected version.
      if (last) messages.push({ role: "assistant", content: last.content });
      messages.push({ role: "user", content: fix });
    },
  };
}

function groqSession(
  apiKey: string,
  first: string,
  signal: AbortSignal,
): Session {
  const messages: GroqMessage[] = [
    { role: "system", content: systemPrompt() },
    { role: "user", content: first },
  ];
  let lastText = "";
  return {
    async ask(onChars) {
      const turn = await groqChat(apiKey, messages, signal);
      lastText = turn.text;
      onChars(turn.text.length);
      return turn;
    },
    followUp(fix) {
      messages.push(
        { role: "assistant", content: lastText },
        { role: "user", content: fix },
      );
    },
  };
}

async function run(
  r: ExplainRequest,
  provider: Provider,
  send: (e: ExplainEvent) => void,
  signal: AbortSignal,
) {
  let material = r.input;
  let sourceUrl: string | undefined;
  if (r.source === "github") {
    send({ type: "status", text: "Fetching the repository" });
    const ctx = await loadGithubContext(r.input, (text) =>
      send({ type: "status", text }),
    );
    material = ctx.text;
    sourceUrl = ctx.blobBase;
    send({
      type: "status",
      text: `Read ${ctx.files.length} file${ctx.files.length === 1 ? "" : "s"} from ${ctx.label}`,
    });
  }

  const first = userPrompt({
    source: r.source,
    material,
    focus: r.focus,
    audience: r.audience,
    sourceUrl,
  });
  const session =
    provider.kind === "groq"
      ? groqSession(provider.apiKey, first, signal)
      : claudeSession(provider.apiKey, first, signal);
  const who = provider.kind === "groq" ? "The AI" : "Claude";

  // A valid diagram that only broke pedagogy rules; used if the fix-up turn fails.
  let fallback:
    | { diagram: Diagram; fixes: string[]; quality: QualityNote[] }
    | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    send({
      type: "status",
      text:
        attempt === 1
          ? `${who} is mapping the moving parts`
          : "Polishing the walkthrough",
    });
    let lastSent = 0;
    const { text, stop } = await session.ask((chars) => {
      if (chars - lastSent > 400) {
        lastSent = chars;
        send({ type: "progress", chars });
      }
    });

    if (stop === "refusal") {
      send({
        type: "error",
        code: "REFUSED",
        message: `${who} declined to explain this. Try rephrasing or a different input.`,
      });
      return;
    }
    if (stop === "max_tokens") {
      send({
        type: "error",
        code: "INVALID",
        message:
          "The explanation ran too long. Try a narrower focus or less code.",
      });
      return;
    }

    let issues: { path: string; message: string }[] = [];
    let quality: QualityNote[] = [];
    try {
      const repaired = repairDiagram(extractJson(text));
      if (repaired.success) {
        quality = lintDiagram(repaired.data);
        // Clean, or already the retry: ship it (remaining notes are shown, not fatal).
        if (quality.length === 0 || attempt === MAX_ATTEMPTS) {
          send({
            type: "done",
            diagram: repaired.data,
            fixes: repaired.fixes,
            quality,
          });
          return;
        }
        fallback = { diagram: repaired.data, fixes: repaired.fixes, quality };
      } else {
        issues = repaired.issues;
      }
    } catch (err) {
      issues = [{ path: "(root)", message: (err as Error).message }];
    }
    if (attempt === MAX_ATTEMPTS) {
      if (fallback) {
        send({ type: "done", ...fallback });
        return;
      }
      send({
        type: "error",
        code: "INVALID",
        message: `The diagram still had ${issues.length} problem(s) after a retry. Please try again.`,
      });
      return;
    }
    session.followUp(fixPrompt(issues, quality));
  }
}

function toErrorEvent(err: unknown, trial = false): ExplainEvent {
  if (err instanceof GithubError)
    return { type: "error", code: "GITHUB", message: err.message };
  if (err instanceof GroqError && trial) {
    // The trial key belongs to the site, so never ask the visitor to "fix" it.
    if (err.status === 429)
      return {
        type: "error",
        code: "TRIAL_BUSY",
        message:
          "The free trial is busy right now. Try again in a minute, or add your own API key.",
      };
    if (err.status === 401 || err.status === 403)
      return {
        type: "error",
        code: "TRIAL_BUSY",
        message:
          "The free trial isn't available right now. Add your own API key to continue.",
      };
  }
  if (err instanceof GroqError) {
    if (err.status === 401 || err.status === 403)
      return {
        type: "error",
        code: "BAD_KEY",
        message: "That API key was rejected. Check it and try again.",
      };
    if (err.status === 429)
      return {
        type: "error",
        code: "API",
        message:
          "Your provider is rate limiting this key. Wait a moment and try again.",
      };
    return {
      type: "error",
      code: "API",
      message: `The AI service returned an error (${err.status}). Try again shortly.`,
    };
  }
  if (err instanceof Anthropic.AuthenticationError)
    return {
      type: "error",
      code: "BAD_KEY",
      message: "That API key was rejected. Check it and try again.",
    };
  if (err instanceof Anthropic.PermissionDeniedError)
    return {
      type: "error",
      code: "BAD_KEY",
      message: "That API key can't use this model.",
    };
  if (err instanceof Anthropic.RateLimitError)
    return {
      type: "error",
      code: "API",
      message: "Rate limited by the AI provider. Wait a moment and try again.",
    };
  if (err instanceof Anthropic.APIError)
    return {
      type: "error",
      code: "API",
      message: `AI provider error (${err.status ?? "network"}). Try again shortly.`,
    };
  if (err instanceof Error && err.name === "AbortError")
    return { type: "error", code: "API", message: "Cancelled." };
  return {
    type: "error",
    code: "API",
    message: "Something went wrong while generating. Try again.",
  };
}
