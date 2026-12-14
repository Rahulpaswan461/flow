"use client";

import clsx from "clsx";
import {
  Code2,
  GitBranch,
  Lightbulb,
  Loader2,
  Pause,
  Play,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useOnScreen, useReducedMotion } from "./motion";

/**
 * The hero's job: show "paste this, get that" without a word of explanation.
 * It types an input, presses Explain, builds a route of stops, then plays it.
 * Three inputs take turns: code, a GitHub repo, a plain-language topic.
 */

type Kind = "code" | "github" | "topic";

interface Scenario {
  kind: Kind;
  input: string;
  status: string[];
  title: string;
  stops: string[];
  steps: string[];
}

const SCENARIOS: Scenario[] = [
  {
    kind: "code",
    input: `function debounce(fn, wait) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}`,
    status: [
      "Reading your code",
      "Picking the parts that matter",
      "Ordering the steps",
    ],
    title: "How debounce works, in 4 stops",
    stops: [
      "A key is pressed",
      "Old timer cancelled",
      "New timer starts",
      "fn finally runs",
    ],
    steps: [
      "Every keystroke calls the debounced function, maybe ten times a second.",
      "First it cancels the timer left over from the last keystroke.",
      "Then it starts a fresh timer for `wait` milliseconds.",
      "Only when typing pauses for that long does fn actually run, once.",
    ],
  },
  {
    kind: "github",
    input: "https://github.com/expressjs/express",
    status: [
      "Reading the repo's key files",
      "Finding the request path",
      "Ordering the steps",
    ],
    title: "How Express handles a request, in 4 stops",
    stops: [
      "Request arrives",
      "Router matches",
      "Middleware runs",
      "Handler replies",
    ],
    steps: [
      "A GET /users request hits the Node server Express wraps.",
      "The router walks its list of routes until one matches the path.",
      "Each middleware gets the request in turn and calls next() to pass it on.",
      "The route handler builds the response and res.send() ends the chain.",
    ],
  },
  {
    kind: "topic",
    input: "How does HTTPS keep my password private?",
    status: [
      "Understanding the question",
      "Choosing a simple model",
      "Ordering the steps",
    ],
    title: "How HTTPS protects you, in 4 stops",
    stops: [
      "You say hello",
      "Server proves who it is",
      "You agree a secret",
      "Everything is scrambled",
    ],
    steps: [
      "Your browser opens a connection and lists the locks it can use.",
      "The site sends a certificate, signed by someone your browser already trusts.",
      "Both sides work out the same secret key without ever sending it.",
      "From now on your password travels scrambled. Anyone listening sees noise.",
    ],
  },
];

const TABS: { kind: Kind; label: string; icon: typeof Code2 }[] = [
  { kind: "code", label: "Code", icon: Code2 },
  { kind: "github", label: "GitHub repo", icon: GitBranch },
  { kind: "topic", label: "Topic", icon: Lightbulb },
];

type Phase = "typing" | "thinking" | "building" | "playing";

export function HeroDemo() {
  const reduced = useReducedMotion();
  const [ref, onScreen] = useOnScreen<HTMLDivElement>();
  const [s, setS] = useState(0);
  const [phase, setPhase] = useState<Phase>("typing");
  const [typed, setTyped] = useState(0);
  const [status, setStatus] = useState(0);
  const [built, setBuilt] = useState(0);
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);

  const sc = SCENARIOS[s]!;
  const running = onScreen && !paused && !reduced;

  const start = (i: number) => {
    setS(i);
    setPhase("typing");
    setTyped(0);
    setStatus(0);
    setBuilt(0);
    setStep(0);
  };

  // Reduced motion: show the finished result and let the visitor step through it.
  useEffect(() => {
    if (!reduced) return;
    setTyped(sc.input.length);
    setBuilt(sc.stops.length);
    setPhase("playing");
  }, [reduced, sc]);

  useEffect(() => {
    if (!running) return;
    let t: ReturnType<typeof setTimeout>;
    if (phase === "typing") {
      if (typed < sc.input.length) {
        const chunk = Math.max(1, Math.ceil(sc.input.length / 55));
        t = setTimeout(
          () => setTyped((n) => Math.min(sc.input.length, n + chunk)),
          32,
        );
      } else t = setTimeout(() => setPhase("thinking"), 450);
    } else if (phase === "thinking") {
      if (status < sc.status.length - 1)
        t = setTimeout(() => setStatus((n) => n + 1), 520);
      else t = setTimeout(() => setPhase("building"), 620);
    } else if (phase === "building") {
      if (built < sc.stops.length)
        t = setTimeout(() => setBuilt((n) => n + 1), 240);
      else t = setTimeout(() => setPhase("playing"), 350);
    } else {
      if (step < sc.steps.length - 1)
        t = setTimeout(() => setStep((n) => n + 1), 2700);
      else t = setTimeout(() => start((s + 1) % SCENARIOS.length), 3200);
    }
    return () => clearTimeout(t);
  }, [running, phase, typed, status, built, step, sc, s]);

  const n = sc.stops.length;
  const x = (i: number) => 7 + (i * 86) / (n - 1);
  const playing = phase === "playing";
  const lineTo = playing ? x(step) : x(0);

  return (
    <div ref={ref} className="w-full">
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgb(16_24_40_/_0.04),0_24px_48px_-16px_rgb(16_24_40_/_0.18)] dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-[0_1px_2px_rgb(16_24_40_/_0.04),0_24px_48px_-16px_rgb(16_24_40_/_0.18)]">
        {/* Input */}
        <div
          role="tablist"
          aria-label="Example inputs"
          className="flex gap-5 border-b border-zinc-200 px-4 dark:border-zinc-800"
        >
          {TABS.map((t, i) => {
            const on = sc.kind === t.kind;
            return (
              <button
                key={t.kind}
                role="tab"
                type="button"
                aria-selected={on}
                onClick={() => start(i)}
                className={clsx(
                  "-mb-px inline-flex items-center gap-1.5 border-b-4 pt-3 pb-2 text-[13.5px] font-semibold transition-colors",
                  on
                    ? "border-indigo-600 text-zinc-900 dark:border-indigo-400 dark:text-zinc-100"
                    : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100",
                )}
              >
                <t.icon className="size-3.5" aria-hidden /> {t.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Play the demo" : "Pause the demo"}
            className="ml-auto grid size-8 self-center place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            hidden={reduced}
          >
            {paused ? (
              <Play className="size-4" />
            ) : (
              <Pause className="size-4" />
            )}
          </button>
        </div>
        <div className="px-4 pt-3.5">
          <pre
            className={clsx(
              "h-[152px] overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 font-mono text-[12.5px] leading-[1.6] whitespace-pre-wrap text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200",
              sc.kind !== "code" && "text-[14px]",
            )}
            aria-label="Example input"
          >
            {sc.input.slice(0, typed)}
            {phase === "typing" && (
              <span className="caret ml-px inline-block h-[1.1em] w-[2px] translate-y-[2px] bg-indigo-600" />
            )}
          </pre>
          <div className="flex h-14 items-center gap-3">
            <span
              className={clsx(
                "inline-flex h-9 items-center gap-2 rounded-lg px-4 text-[14px] font-semibold transition-all duration-200",
                phase === "thinking"
                  ? "bg-brand scale-95 text-white"
                  : phase === "typing"
                    ? "bg-zinc-200 text-zinc-500 dark:bg-zinc-800"
                    : "btn-brand",
              )}
              aria-hidden
            >
              {phase === "thinking" && (
                <Loader2 className="size-4 animate-spin" />
              )}
              Explain it
            </span>
            <span
              key={`${s}-${phase}-${status}`}
              className="caption-in truncate text-[13.5px] text-zinc-500 dark:text-zinc-400"
              aria-live="polite"
            >
              {phase === "typing"
                ? "Paste anything you're stuck on"
                : phase === "thinking"
                  ? `${sc.status[status]}…`
                  : sc.title}
            </span>
          </div>
        </div>

        {/* Output */}
        <div className="border-t border-zinc-200 bg-paper px-4 pt-4 pb-4 dark:border-zinc-800 dark:bg-zinc-950/60">
          <div className="relative h-[92px]">
            {built === 0 && (
              <p className="absolute inset-x-0 top-1 text-center text-[13.5px] text-zinc-400 dark:text-zinc-500">
                {phase === "thinking"
                  ? "Drawing your walkthrough…"
                  : "Your walkthrough appears here"}
              </p>
            )}
            <div
              className="absolute top-[14px] h-2 rounded-full bg-rail transition-[width] duration-500 dark:bg-zinc-700"
              style={{
                left: `${x(0)}%`,
                width: `${built > 1 ? x(built - 1) - x(0) : 0}%`,
              }}
            />
            <div
              className="bg-brand absolute top-[14px] h-2 rounded-full transition-[width] duration-700 ease-snappy"
              style={{ left: `${x(0)}%`, width: `${lineTo - x(0)}%` }}
            />
            {sc.stops.map((label, i) => {
              const shown = i < built;
              const here = playing && i === step;
              const passed = playing && i < step;
              return (
                <div
                  key={`${s}-${i}`}
                  className="absolute top-0 flex w-[24%] -translate-x-1/2 flex-col items-center text-center"
                  style={{ left: `${x(i)}%` }}
                >
                  <span
                    className={clsx(
                      "block rounded-full border-[5px] transition-all duration-300",
                      !shown && "scale-0 opacity-0",
                      here
                        ? "size-9 -mt-[5px] border-indigo-600 bg-white shadow-[0_0_0_4px_rgb(68_76_231_/_0.18)] dark:border-indigo-400 dark:bg-zinc-950"
                        : "size-[26px] bg-white dark:bg-zinc-950",
                      !here &&
                        (passed
                          ? "border-indigo-600 dark:border-indigo-400"
                          : "border-zinc-400 dark:border-zinc-500"),
                    )}
                    style={{
                      transitionDelay:
                        shown && phase === "building" ? "0ms" : undefined,
                    }}
                  />
                  <span
                    className={clsx(
                      "mt-2 text-[12.5px] leading-tight transition-all duration-300",
                      !shown && "translate-y-1 opacity-0",
                      here
                        ? "font-semibold text-zinc-900 dark:text-white"
                        : "font-medium text-zinc-500 dark:text-zinc-400",
                    )}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
          <div
            className={clsx(
              "mt-2 flex min-h-[78px] items-start gap-3 rounded-xl bg-midnight px-4 py-3.5 text-white ring-1 ring-white/5 transition-opacity duration-300 dark:bg-zinc-800",
              !playing && "opacity-0",
            )}
          >
            <button
              type="button"
              onClick={() => setStep((v) => (v + 1) % sc.steps.length)}
              className="bg-brand mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold text-white tabular-nums"
              aria-label="Next stop"
              tabIndex={playing ? 0 : -1}
            >
              {step + 1} of {sc.steps.length}
            </button>
            <p
              key={`${s}-${step}`}
              className="caption-in text-[15px] leading-snug font-medium text-pretty"
            >
              {sc.steps[step]?.replace(/`/g, "")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
