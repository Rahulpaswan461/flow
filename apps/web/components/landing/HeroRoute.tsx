"use client";

import clsx from "clsx";
import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * The landing page's one bold moment: Two Sum drawn as a transit line.
 * Blue = travelled, grey = still ahead, yellow = where you are. Below it, a station
 * sign carries the narration and the live state (array, pointer, map).
 */

type Seg = "ab" | "bc" | "cd" | "loop";
type StopId = "a" | "b" | "c" | "d";

const STOPS: { id: StopId; x: number; label: string }[] = [
  { id: "a", x: 70, label: "Take nums[i]" },
  { id: "b", x: 245, label: "Find the partner" },
  { id: "c", x: 420, label: "Check the map" },
  { id: "d", x: 600, label: "Return the pair" },
];
const Y = 64;

const SEGS: Record<Seg, string> = {
  ab: `M70 ${Y} H245`,
  bc: `M245 ${Y} H420`,
  cd: `M420 ${Y} H600`,
  loop: `M420 ${Y} V122 Q420 146 396 146 H94 Q70 146 70 122 V${Y}`,
};

const NUMS = [3, 8, 11, 4, 7];

const STEPS: { at: StopId; lit: Seg[]; i: number; seen: [number, number][]; text: string; found?: boolean }[] = [
  { at: "a", lit: [], i: 0, seen: [], text: "Start at i = 0. We hold 3 and want a pair that adds up to 15." },
  { at: "b", lit: ["ab"], i: 0, seen: [], text: "3 needs a 12. That's the partner to look for." },
  { at: "a", lit: ["ab", "bc", "loop"], i: 1, seen: [[3, 0]], text: "No 12 in the map yet, so remember 3 at index 0 and move to 8." },
  { at: "a", lit: ["ab", "bc", "loop"], i: 2, seen: [[3, 0], [8, 1]], text: "8 needs a 7. Not seen either. Remember it, move to 11." },
  { at: "c", lit: ["ab", "bc"], i: 3, seen: [[3, 0], [8, 1], [11, 2]], text: "4 needs an 11, and 11 is already in the map at index 2." },
  { at: "d", lit: ["ab", "bc", "cd"], i: 3, seen: [[3, 0], [8, 1], [11, 2]], text: "Return [2, 3]. One pass over the array, no second loop.", found: true },
];

export function HeroRoute() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  // Autoplay unless the visitor asked for less motion.
  useEffect(() => {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(true);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 3200);
    return () => clearInterval(t);
  }, [playing]);

  const s = STEPS[step]!;
  const at = STOPS.find((x) => x.id === s.at)!;
  const visited = new Set<StopId>(["a", ...(s.lit.includes("ab") ? (["b"] as const) : []), ...(s.lit.includes("bc") ? (["c"] as const) : []), ...(s.lit.includes("cd") ? (["d"] as const) : [])]);

  return (
    <figure className="w-full" aria-label="Example walkthrough: Two Sum, played stop by stop">
      <div className="relative">
        <svg viewBox="0 0 660 160" className="w-full overflow-visible" role="img" aria-label={`Stop ${step + 1} of ${STEPS.length}: ${at.label}`}>
          {/* Rails first, then travelled line on top. */}
          {(Object.keys(SEGS) as Seg[]).map((k) => (
            <path key={k} d={SEGS[k]} fill="none" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" className="stroke-rail dark:stroke-zinc-700" />
          ))}
          {(Object.keys(SEGS) as Seg[]).map((k) => (
            <path
              key={`lit-${k}`}
              d={SEGS[k]}
              fill="none"
              strokeWidth={10}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              className="route-draw stroke-indigo-600 dark:stroke-indigo-400"
              style={{ strokeDasharray: 1, strokeDashoffset: s.lit.includes(k) ? 0 : 1 }}
            />
          ))}
          <text x={245} y={134} textAnchor="middle" className="fill-zinc-500 text-[14px] max-sm:hidden dark:fill-zinc-400">
            not found yet: remember it, i + 1
          </text>

          {STOPS.map((stop) => {
            const here = stop.id === s.at;
            const seen = visited.has(stop.id);
            return (
              <g key={stop.id}>
                <circle
                  cx={stop.x}
                  cy={Y}
                  r={here ? 17 : 11}
                  strokeWidth={5}
                  className={clsx(
                    "route-stop",
                    here ? "fill-signal stroke-ink dark:stroke-zinc-950" : seen ? "fill-white stroke-indigo-600 dark:fill-zinc-950 dark:stroke-indigo-400" : "fill-white stroke-rail dark:fill-zinc-950 dark:stroke-zinc-700",
                  )}
                />
                <text
                  x={stop.x}
                  y={Y - 32}
                  textAnchor={stop.id === "a" ? "start" : stop.id === "d" ? "end" : "middle"}
                  dx={stop.id === "a" ? -12 : stop.id === "d" ? 12 : 0}
                  className={clsx("text-[16px] max-sm:hidden", here ? "fill-ink font-bold dark:fill-white" : "fill-zinc-500 font-medium dark:fill-zinc-400")}
                >
                  {stop.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Station sign */}
      <div className="mt-4 rounded-xl bg-ink text-white dark:bg-zinc-800">
        <div className="flex items-start gap-3 p-4 sm:p-5">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause example" : "Play example"}
            className="grid size-9 shrink-0 place-items-center rounded-full bg-signal text-ink transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
          >
            {playing ? <Pause className="size-4" fill="currentColor" /> : <Play className="size-4 translate-x-px" fill="currentColor" />}
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-zinc-300">
              Stop {step + 1} of {STEPS.length}, {at.label.toLowerCase()}
            </p>
            <p key={step} className="caption-in mt-1 min-h-[3.1em] text-[17px] leading-snug font-medium text-pretty">
              {s.text}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-start gap-x-8 gap-y-3 border-t border-white/10 px-4 py-4 sm:px-5">
          <div>
            <p className="mb-1.5 font-mono text-[12px] text-zinc-400">nums, target = 15</p>
            <ol className="flex gap-1.5">
              {NUMS.map((n, idx) => {
                const cur = idx === s.i;
                const pair = s.found && (idx === 2 || idx === 3);
                return (
                  <li key={idx} className="flex flex-col items-center">
                    <span
                      className={clsx(
                        "grid size-9 place-items-center rounded-md font-mono text-[14px] font-semibold transition-colors duration-300",
                        pair ? "bg-emerald-400 text-ink" : cur ? "bg-signal text-ink" : "bg-white/8 text-zinc-200",
                      )}
                    >
                      {n}
                    </span>
                    <span className={clsx("mt-1 h-4 font-mono text-[12px]", cur ? "text-signal" : "text-transparent")} aria-hidden={!cur}>
                      i
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="min-w-0">
            <p className="mb-1.5 font-mono text-[12px] text-zinc-400">seen</p>
            <p className="flex min-h-9 flex-wrap items-center gap-1.5 font-mono text-[13px]">
              {s.seen.length === 0 ? (
                <span className="text-zinc-500">empty</span>
              ) : (
                s.seen.map(([v, i]) => (
                  <span key={v} className="value-pop rounded-md bg-white/8 px-2 py-1 text-zinc-200">
                    {v}: {i}
                  </span>
                ))
              )}
            </p>
          </div>
        </div>
      </div>
      <ol className="mt-3 flex gap-1.5" aria-label="Jump to a stop">
        {STEPS.map((_, i) => (
          <li key={i} className="flex-1">
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStep(i);
              }}
              aria-label={`Go to stop ${i + 1}`}
              aria-current={i === step ? "step" : undefined}
              className="flex h-5 w-full items-center"
            >
              <span className={clsx("h-1.5 w-full rounded-full transition-colors", i < step ? "bg-indigo-600 dark:bg-indigo-400" : i === step ? "bg-signal" : "bg-rail dark:bg-zinc-700")} />
            </button>
          </li>
        ))}
      </ol>
    </figure>
  );
}
