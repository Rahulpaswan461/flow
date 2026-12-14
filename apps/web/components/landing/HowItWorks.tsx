"use client";

import clsx from "clsx";
import {
  Check,
  Clock,
  MousePointerClick,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useOnScreen, useReducedMotion } from "./motion";

const STEPS = [
  {
    icon: MousePointerClick,
    title: "Give it something you're stuck on",
    body: "Paste a function, link a public GitHub repo, or ask a question in plain words. Add a focus if you have one.",
    time: "10 seconds",
  },
  {
    icon: Sparkles,
    title: "Flow maps it for you",
    body: "AI picks the four to eight parts that matter, connects them in the order things happen, and writes a short explanation for each step.",
    time: "30 to 90 seconds",
  },
  {
    icon: PlayCircle,
    title: "Play it like a lesson",
    body: "Step through at your own pace with the real code and live values beside you. Guess what happens next to check you've got it.",
    time: "At your own pace",
  },
];

const STEP_MS = 5200;

/** "How it works": three steps on the left, a live preview of the active step on the right. */
export function HowItWorks({ onOpen }: { onOpen?: () => void }) {
  const [active, setActive] = useState(0);
  const [hold, setHold] = useState(false);
  const [ref, onScreen] = useOnScreen<HTMLDivElement>();
  const reduced = useReducedMotion();
  const auto = onScreen && !hold && !reduced;

  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(
      () => setActive((a) => (a + 1) % STEPS.length),
      STEP_MS,
    );
    return () => clearTimeout(t);
  }, [auto, active]);

  return (
    <div
      ref={ref}
      className="mt-14 grid gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-center lg:gap-14"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
    >
      <ol className="relative">
        {/* Rail behind the step numbers, filled up to the active step. */}
        <span
          aria-hidden
          className="absolute top-6 bottom-6 left-[19px] w-0.5 rounded-full bg-zinc-200 dark:bg-zinc-800"
        />
        <span
          aria-hidden
          className="bg-brand absolute top-6 left-[19px] w-0.5 rounded-full transition-[height] duration-700 ease-snappy"
          style={{
            height: `calc((100% - 48px) * ${active / (STEPS.length - 1)})`,
          }}
        />
        {STEPS.map((s, i) => {
          const on = i === active;
          const done = i < active;
          return (
            <li key={s.title} className="relative">
              <button
                type="button"
                aria-current={on ? "step" : undefined}
                onClick={() => setActive(i)}
                onFocus={() => setHold(true)}
                onBlur={() => setHold(false)}
                className={clsx(
                  "group flex w-full gap-4 rounded-2xl p-3 pr-5 text-left transition-colors duration-300",
                  on
                    ? "bg-white shadow-[0_1px_2px_rgb(16_24_40_/_0.05),0_12px_32px_-16px_rgb(79_70_229_/_0.35)] ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800"
                    : "hover:bg-zinc-100/70 dark:hover:bg-zinc-900/60",
                )}
              >
                <span
                  className={clsx(
                    "relative z-10 grid size-10 shrink-0 place-items-center rounded-full text-[15px] font-semibold transition-all duration-300",
                    on || done
                      ? "bg-brand text-white shadow-[0_4px_12px_-4px_rgb(99_70_230_/_0.6)]"
                      : "bg-white text-zinc-500 ring-1 ring-zinc-300 dark:bg-zinc-950 dark:text-zinc-400 dark:ring-zinc-700",
                  )}
                >
                  {done ? (
                    <Check
                      key="done"
                      className="hiw-pop size-[18px]"
                      strokeWidth={3}
                      aria-hidden
                    />
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="min-w-0 flex-1 pt-1.5">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span
                      className={clsx(
                        "text-[17px] font-semibold tracking-[-0.01em] transition-colors",
                        on
                          ? "text-zinc-900 dark:text-zinc-50"
                          : "text-zinc-700 dark:text-zinc-300",
                      )}
                    >
                      {s.title}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[12.5px] text-zinc-500">
                      <Clock className="size-3.5" aria-hidden />
                      {s.time}
                    </span>
                  </span>
                  <span
                    className={clsx(
                      "grid transition-[grid-template-rows,opacity] duration-500 ease-snappy",
                      on
                        ? "grid-rows-[1fr] opacity-100"
                        : "grid-rows-[0fr] opacity-0 lg:grid-rows-[1fr] lg:opacity-60",
                    )}
                  >
                    <span className="overflow-hidden">
                      <span className="block pt-1.5 text-[15px] leading-[1.6] text-zinc-600 dark:text-zinc-400">
                        {s.body}
                      </span>
                    </span>
                  </span>
                  {/* Time until the next step plays, so the auto-advance never surprises anyone. */}
                  <span
                    aria-hidden
                    className="mt-3 block h-[3px] overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
                  >
                    {on && (
                      <span
                        key={`${active}-${auto}`}
                        className={clsx(
                          "bg-brand block h-full origin-left",
                          auto ? "hiw-timer" : "scale-x-100",
                        )}
                        style={{ animationDuration: `${STEP_MS}ms` }}
                      />
                    )}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div>
        <div
          className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgb(16_24_40_/_0.04),0_24px_48px_-16px_rgb(79_70_229_/_0.25)] dark:border-zinc-800 dark:bg-zinc-900"
          aria-live="polite"
        >
          <div
            className="flex h-10 items-center gap-1.5 border-b border-zinc-200 bg-zinc-50 px-4 dark:border-zinc-800 dark:bg-zinc-950/60"
            aria-hidden
          >
            <span className="size-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            <span className="size-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            <span className="size-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            <span className="ml-3 text-[12.5px] font-medium text-zinc-500">
              Step {active + 1} of 3:{" "}
              {
                ["Your input", "Building the map", "Playing the walkthrough"][
                  active
                ]
              }
            </span>
          </div>
          <div
            key={active}
            className="relative h-[340px] p-4 sm:h-[360px] sm:p-6"
          >
            {active === 0 && <InputScene />}
            {active === 1 && <MapScene />}
            {active === 2 && <PlayScene reduced={reduced} />}
          </div>
        </div>
        {onOpen && (
          <p className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1 text-[14px] text-zinc-500">
            This preview is a real walkthrough, trimmed down.
            <button
              type="button"
              onClick={onOpen}
              className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 underline decoration-indigo-600/30 decoration-2 underline-offset-4 transition hover:decoration-indigo-600 dark:text-indigo-400"
            >
              <PlayCircle className="size-4" aria-hidden /> Play the full JWT
              login walkthrough
            </button>
          </p>
        )}
      </div>
    </div>
  );
}

const QUESTION = "How does logging in with JWT refresh tokens work?";

function InputScene() {
  return (
    <div className="flex h-full flex-col">
      <div className="hiw-in flex gap-1.5" style={{ animationDelay: "0ms" }}>
        {["Code", "GitHub repo", "Question"].map((t, i) => (
          <span
            key={t}
            className={clsx(
              "rounded-full border px-3 py-1 text-[13px] font-medium",
              i === 2
                ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-300"
                : "border-zinc-200 text-zinc-500 dark:border-zinc-700",
            )}
          >
            {t}
          </span>
        ))}
      </div>
      <div
        className="hiw-in mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-950"
        style={{ animationDelay: "120ms" }}
      >
        <p className="text-[12px] font-medium text-zinc-500">Your question</p>
        <p className="mt-1.5 font-mono text-[14.5px] leading-relaxed text-zinc-900 dark:text-zinc-100">
          <span
            className="hiw-type inline-block max-w-full overflow-hidden align-bottom whitespace-nowrap"
            style={{ ["--chars" as string]: QUESTION.length }}
          >
            {QUESTION}
          </span>
          <span className="caret ml-px inline-block h-[1.1em] w-[2px] translate-y-[3px] bg-indigo-600" />
        </p>
      </div>
      <div
        className="hiw-in mt-4 flex flex-wrap items-center gap-3"
        style={{ animationDelay: "240ms" }}
      >
        <span className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[13px] text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
          Focus:{" "}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            why two tokens?
          </span>
        </span>
        <span className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[13px] text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
          Explain for:{" "}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            New to this
          </span>
        </span>
      </div>
      <div className="mt-auto flex items-center justify-between">
        <span className="text-[13px] text-zinc-500">
          Works with code, repos and plain questions
        </span>
        <span className="hiw-press btn-brand rounded-lg px-4 py-2 text-[14px] font-semibold">
          Explain it
        </span>
      </div>
    </div>
  );
}

const NODES = [
  { id: "browser", label: "Browser", x: 12, y: 24 },
  { id: "api", label: "Login API", x: 50, y: 24 },
  { id: "db", label: "User DB", x: 88, y: 24 },
  { id: "signer", label: "Token signer", x: 30, y: 76 },
  { id: "refresh", label: "Refresh store", x: 72, y: 76 },
];
const EDGES: [number, number, string][] = [
  [0, 1, "sign in"],
  [1, 2, "find user"],
  [1, 3, "make tokens"],
  [3, 4, "store"],
];

function MapGraph({
  activeNode,
  activeEdge,
  packet,
  animate,
}: {
  activeNode?: number;
  activeEdge?: number;
  packet?: boolean;
  animate: boolean;
}) {
  return (
    <div className="relative h-full">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
        aria-hidden
      >
        {EDGES.map(([a, b], i) => {
          const A = NODES[a]!;
          const B = NODES[b]!;
          const on = activeEdge === i;
          return (
            <line
              key={i}
              x1={A.x}
              y1={A.y}
              x2={B.x}
              y2={B.y}
              pathLength={1}
              vectorEffect="non-scaling-stroke"
              className={clsx(
                "transition-[stroke,stroke-width] duration-300",
                animate && "hiw-draw",
                on
                  ? "stroke-indigo-600 dark:stroke-indigo-400"
                  : "stroke-zinc-300 dark:stroke-zinc-600",
              )}
              strokeWidth={on ? 3 : 2}
              style={
                animate ? { animationDelay: `${600 + i * 260}ms` } : undefined
              }
            />
          );
        })}
      </svg>
      {EDGES.map(([a, b, label], i) => {
        const A = NODES[a]!;
        const B = NODES[b]!;
        return (
          <span
            key={label}
            className={clsx(
              "absolute hidden -translate-x-1/2 -translate-y-1/2 rounded-md px-1.5 py-0.5 text-[11px] sm:block font-medium whitespace-nowrap transition-colors duration-300",
              animate && "hiw-in",
              activeEdge === i
                ? "bg-indigo-600 text-white"
                : "bg-white text-zinc-500 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-700",
            )}
            style={{
              left: `${(A.x + B.x) / 2}%`,
              top: A.y === B.y ? `calc(${A.y}% - 22px)` : `${(A.y + B.y) / 2}%`,
              animationDelay: animate ? `${900 + i * 260}ms` : undefined,
            }}
          >
            {label}
          </span>
        );
      })}
      {packet && activeEdge !== undefined && <Packet edge={activeEdge} />}
      {NODES.map((n, i) => {
        const on = activeNode === i;
        return (
          <span
            key={n.id}
            className={clsx(
              "absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border bg-white px-2 py-1.5 text-[11.5px] sm:rounded-xl sm:px-3 sm:py-2 sm:text-[13px] font-semibold whitespace-nowrap transition-all duration-300 dark:bg-zinc-900",
              animate && "hiw-pop",
              on
                ? "border-indigo-500 text-zinc-900 shadow-[0_0_0_4px_rgb(99_102_241_/_0.18),0_10px_24px_-10px_rgb(79_70_229_/_0.5)] dark:border-indigo-400 dark:text-zinc-50"
                : activeNode !== undefined
                  ? "border-zinc-200 text-zinc-400 dark:border-zinc-700 dark:text-zinc-500"
                  : "border-zinc-200 text-zinc-800 shadow-sm dark:border-zinc-700 dark:text-zinc-100",
            )}
            style={{
              left: `${n.x}%`,
              top: `${n.y}%`,
              animationDelay: animate ? `${i * 120}ms` : undefined,
            }}
          >
            {n.label}
          </span>
        );
      })}
    </div>
  );
}

function MapScene() {
  return (
    <div className="flex h-full flex-col">
      <div className="hiw-in flex items-center gap-2 text-[13px] text-zinc-500">
        <span className="relative flex size-2">
          <span className="ping-ring absolute inset-0 rounded-full bg-indigo-500" />
          <span className="relative size-2 rounded-full bg-indigo-600" />
        </span>
        Picking the parts that matter and connecting them in order
      </div>
      <div className="relative mt-2 min-h-0 flex-1 px-4 sm:px-6">
        <MapGraph animate />
        {/* One light sweep while the map is being built. */}
        <span
          aria-hidden
          className="hiw-scan pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-indigo-500/10 to-transparent"
        />
      </div>
      <div
        className="hiw-in flex flex-wrap gap-2 text-[12.5px]"
        style={{ animationDelay: "1800ms" }}
      >
        {(
          [
            [5, "parts"],
            [4, "connections"],
            [6, "steps written"],
          ] as const
        ).map(([n, t], k) => (
          <span
            key={t}
            className="rounded-full bg-zinc-100 px-2.5 py-1 font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
          >
            <CountUp to={n} delay={1800 + k * 150} /> {t}
          </span>
        ))}
      </div>
    </div>
  );
}

const PLAY = [
  {
    node: 0,
    edge: 0,
    text: "You type your email and password. The browser sends them to the login API.",
  },
  {
    node: 1,
    edge: 1,
    text: "The API looks you up and checks the password against the stored hash.",
  },
  {
    node: 3,
    edge: 2,
    text: "It signs two tokens: a short-lived access token and a long-lived refresh token.",
  },
  {
    node: 4,
    edge: 3,
    text: "The refresh token is saved, so you stay signed in after the access token expires.",
  },
];

function PlayScene({ reduced }: { reduced: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(
      () => setI((v) => Math.min(v + 1, PLAY.length - 1)),
      1250,
    );
    return () => clearInterval(t);
  }, [reduced]);
  const p = PLAY[i]!;
  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1 px-4 sm:px-6">
        <MapGraph
          activeNode={p.node}
          activeEdge={p.edge}
          animate={false}
          packet={!reduced}
        />
      </div>
      <div className="mt-3 flex items-start gap-3 rounded-xl bg-ink px-4 py-3 text-white dark:bg-zinc-800">
        <span className="bg-brand mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums">
          {i + 1} of {PLAY.length}
        </span>
        <p key={i} className="hiw-in text-[14px] leading-snug">
          {p.text}
        </p>
      </div>
      <div className="mt-3 flex gap-1.5" aria-hidden>
        {PLAY.map((_, k) => (
          <span
            key={k}
            className={clsx(
              "h-1.5 flex-1 rounded-full transition-colors duration-300",
              k <= i ? "bg-brand" : "bg-zinc-200 dark:bg-zinc-700",
            )}
          />
        ))}
      </div>
    </div>
  );
}

/** A small glowing dot that travels along the active connection, like data moving. */
function Packet({ edge }: { edge: number }) {
  const [a, b] = EDGES[edge]!;
  const A = NODES[a]!;
  const B = NODES[b]!;
  return (
    <span
      key={edge}
      aria-hidden
      className="hiw-packet absolute z-10 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_3px_rgb(99_102_241),0_0_18px_4px_rgb(99_102_241_/_0.6)]"
      style={
        {
          "--x1": `${A.x}%`,
          "--y1": `${A.y}%`,
          "--x2": `${B.x}%`,
          "--y2": `${B.y}%`,
        } as React.CSSProperties
      }
    />
  );
}

/** Counts from 0 up to a number once, after an optional delay. */
function CountUp({ to, delay = 0 }: { to: number; delay?: number }) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduced) {
      setN(to);
      return;
    }
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - start) / 700));
      setN(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, delay, reduced]);
  return <span className="tabular-nums">{n}</span>;
}
