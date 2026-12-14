import type { DiagramStep, JsonValue } from "@flow-diagram/schema";

/* -------------------------------------------------------------------------- */
/*  Narration                                                                  */
/* -------------------------------------------------------------------------- */

const WHY = /\b(because|so that|which means|that's why|this is why|that is why|so we|so the|so it|otherwise|in order to|the reason)\b/i;

/** Splits narration into sentences and marks the one that explains *why*. */
export function narrationParts(narration: string): { text: string; why: boolean }[] {
  const parts = narration.split(/(?<=[.!?])\s+(?=[A-Z0-9"'`(])/).filter((s) => s.trim());
  const whyIndex = parts.findIndex((p) => WHY.test(p));
  return parts.map((text, i) => ({ text, why: i === whyIndex }));
}

/* -------------------------------------------------------------------------- */
/*  State visualisation                                                        */
/* -------------------------------------------------------------------------- */

type Primitive = string | number | boolean | null;
const isPrimitive = (v: JsonValue): v is Primitive => v === null || ["string", "number", "boolean"].includes(typeof v);

/** Names that usually index into an array: two pointers, windows, binary search, loops. */
const POINTER_NAME = /^(i|j|k|l|r|lo|hi|low|high|mid|left|right|start|end|slow|fast|head|tail|ptr|p|q|idx|index|cur|curr|current|pos|window_?start|window_?end|top)$/i;

export interface ArrayView {
  key: string;
  items: Primitive[];
  /** Cell index → pointer names that point at it. */
  pointers: Map<number, string[]>;
}

/**
 * Finds arrays worth drawing as cells, and integer variables that look like
 * pointers into them. Pointers attach to the first drawable array they fit.
 */
export function arrayViews(state: Record<string, JsonValue>): { arrays: ArrayView[]; pointerKeys: Set<string> } {
  const arrays: ArrayView[] = [];
  for (const [key, value] of Object.entries(state)) {
    if (Array.isArray(value) && value.length > 0 && value.length <= 24 && value.every(isPrimitive)) {
      arrays.push({ key, items: value as Primitive[], pointers: new Map() });
    }
  }
  const pointerKeys = new Set<string>();
  if (arrays.length === 0) return { arrays, pointerKeys };
  for (const [key, value] of Object.entries(state)) {
    if (typeof value !== "number" || !Number.isInteger(value) || !POINTER_NAME.test(key)) continue;
    const target = arrays.find((a) => value >= 0 && value < a.items.length);
    if (!target) continue;
    const list = target.pointers.get(value) ?? [];
    list.push(key);
    target.pointers.set(value, list);
    pointerKeys.add(key);
  }
  return { arrays, pointerKeys };
}

/** Numeric history of each key up to and including `index`, for sparklines. */
export function numericSeries(steps: readonly DiagramStep[], index: number): Map<string, number[]> {
  const series = new Map<string, number[]>();
  for (let i = 0; i <= index && i < steps.length; i++) {
    for (const [k, v] of Object.entries(steps[i]?.stateSnapshot ?? {})) {
      const n = typeof v === "number" ? v : typeof v === "string" && /^-?\d+(\.\d+)?%?$/.test(v) ? Number.parseFloat(v) : null;
      if (n === null || !Number.isFinite(n)) continue;
      const list = series.get(k) ?? [];
      list.push(n);
      series.set(k, list);
    }
  }
  return series;
}

/** SVG polyline points for a tiny sparkline. */
export function sparklinePoints(values: readonly number[], width: number, height: number): string {
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - 1 - ((v - min) / span) * (height - 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

/* -------------------------------------------------------------------------- */
/*  Predict mode                                                               */
/* -------------------------------------------------------------------------- */

export type QuizMode = "choice" | "node";

export interface Quiz {
  /** Step index the learner is predicting. */
  target: number;
  mode: QuizMode;
  /** Option index (choice) or node id (node), once answered. */
  answer?: number | string;
  correct?: boolean;
}

export function quizFor(steps: readonly DiagramStep[], target: number): Quiz | null {
  const step = steps[target];
  if (!step) return null;
  if (step.checkpoint) return { target, mode: "choice" };
  if (step.activeNodeIds.length === 0) return null; // nothing to point at
  return { target, mode: "node" };
}

export function gradeQuiz(quiz: Quiz, steps: readonly DiagramStep[], answer: number | string): Quiz {
  const step = steps[quiz.target];
  const correct =
    quiz.mode === "choice"
      ? typeof answer === "number" && answer === step?.checkpoint?.answerIndex
      : typeof answer === "string" && (step?.activeNodeIds.includes(answer) ?? false);
  return { ...quiz, answer, correct };
}

export interface Score {
  right: number;
  total: number;
}

export function scoreMessage({ right, total }: Score): string {
  if (total === 0) return "Turn on Predict mode next time to test yourself as you go.";
  const ratio = right / total;
  if (ratio === 1) return "Perfect run. You can predict every move, so you really understand this.";
  if (ratio >= 0.7) return "Strong. Replay the steps you missed and they'll click.";
  if (ratio >= 0.4) return "Good start. Replay it once more and watch the state panel closely.";
  return "This one's tricky. Replay it slowly, then try Predict mode again.";
}
