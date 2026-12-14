import type { Diagram, QualityNote } from "@flow-diagram/schema";

export const SOURCES = ["code", "github", "topic"] as const;
export type Source = (typeof SOURCES)[number];

export const AUDIENCES = ["beginner", "developer", "expert"] as const;
export type Audience = (typeof AUDIENCES)[number];

export interface ExplainRequest {
  source: Source;
  input: string;
  focus?: string;
  audience: Audience;
}

/** Newline-delimited JSON events streamed from /api/explain. */
export type ExplainEvent =
  | { type: "status"; text: string }
  | { type: "progress"; chars: number }
  | { type: "done"; diagram: Diagram; fixes: string[]; quality: QualityNote[] }
  | { type: "error"; code: "NO_KEY" | "BAD_KEY" | "BAD_INPUT" | "GITHUB" | "REFUSED" | "INVALID" | "API" | "TRIAL_LIMIT" | "TRIAL_BUSY"; message: string };

export const LIMITS = { code: 60_000, topic: 2_000, focus: 500 } as const;
