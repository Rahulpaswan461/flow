/**
 * Groq (OpenAI-compatible chat completions) client used for the free trial.
 * Plain fetch, no SDK: one request per turn, JSON object mode on.
 */

export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
export const GROQ_DEFAULT_MODEL = "openai/gpt-oss-120b";

export interface GroqMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GroqTurn {
  text: string;
  stop: "ok" | "max_tokens";
}

export class GroqError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "GroqError";
  }
}

export function groqModel(): string {
  return process.env.GROQ_MODEL?.trim() || GROQ_DEFAULT_MODEL;
}

export async function groqChat(
  apiKey: string,
  messages: GroqMessage[],
  signal?: AbortSignal,
): Promise<GroqTurn> {
  const model = groqModel();
  const maxTokens = Number(process.env.GROQ_MAX_TOKENS) || 32_000;
  let res: Response;
  try {
    res = await fetch(GROQ_URL, {
      method: "POST",
      signal: signal ?? null,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.4,
        max_completion_tokens: maxTokens,
        response_format: { type: "json_object" },
        // gpt-oss models reason before answering; other models ignore the field's absence.
        ...(model.startsWith("openai/gpt-oss")
          ? { reasoning_effort: "medium" }
          : {}),
      }),
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new GroqError(503, "Couldn't reach Groq.");
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      error?: { message?: string; code?: string; failed_generation?: string };
    } | null;
    // JSON mode rejects replies that aren't valid JSON. Hand the raw text to the repair loop instead.
    if (res.status === 400 && body?.error?.code === "json_validate_failed") {
      return { text: body.error.failed_generation ?? "", stop: "ok" };
    }
    throw new GroqError(
      res.status,
      body?.error?.message ?? `Groq API error ${res.status}`,
    );
  }

  const data = (await res.json()) as {
    choices?: {
      message?: { content?: string | null };
      finish_reason?: string;
    }[];
  };
  const choice = data.choices?.[0];
  return {
    text: choice?.message?.content ?? "",
    stop: choice?.finish_reason === "length" ? "max_tokens" : "ok",
  };
}

/**
 * A small in-memory limit per visitor, so one person can't spend the whole trial key.
 * Resets when the server restarts; good enough for a single instance.
 */
const usage = new Map<string, { day: string; count: number }>();

export function trialLimit(): number {
  const n = Number(process.env.FREE_TRIAL_DAILY_LIMIT);
  return Number.isFinite(n) && n > 0 ? n : 20;
}

export function takeTrialSlot(visitor: string, now = new Date()): boolean {
  const day = now.toISOString().slice(0, 10);
  const u = usage.get(visitor);
  const count = u && u.day === day ? u.count : 0;
  if (count >= trialLimit()) return false;
  usage.set(visitor, { day, count: count + 1 });
  return true;
}

export function resetTrialUsage() {
  usage.clear();
}
