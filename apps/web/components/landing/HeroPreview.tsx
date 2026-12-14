"use client";

import clsx from "clsx";
import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";

/** A tiny, self-playing mock of the viewer so visitors see the idea before reading anything. */
const NODES = [
  { id: "a", label: "Browser", sub: "POST /login", x: 6, y: 14 },
  { id: "b", label: "Auth API", sub: "verifies password", x: 56, y: 14 },
  { id: "c", label: "User DB", sub: "SELECT user", x: 56, y: 62 },
  { id: "d", label: "JWT signer", sub: "signs token", x: 6, y: 62 },
] as const;
const EDGES = [
  { from: "a", to: "b", label: "credentials" },
  { from: "b", to: "c", label: "lookup" },
  { from: "b", to: "d", label: "sign" },
  { from: "d", to: "a", label: "token" },
] as const;
const STEPS = [
  { nodes: ["a", "b"], edge: 0, text: "The browser sends the email and password to the Auth API." },
  { nodes: ["b", "c"], edge: 1, text: "The API looks the user up and checks the password hash." },
  { nodes: ["b", "d"], edge: 2, text: "Credentials match, so it asks the signer for a token." },
  { nodes: ["d", "a"], edge: 3, text: "A signed JWT goes back. Every later request carries it." },
];

const centre = (id: string) => {
  const n = NODES.find((x) => x.id === id)!;
  return { x: n.x + 19, y: n.y + 7 };
};

export function HeroPreview() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 2600);
    return () => clearInterval(t);
  }, [playing]);

  const s = STEPS[step]!;
  return (
    <div
      aria-hidden
      className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl shadow-indigo-500/5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex items-center gap-1.5 border-b border-zinc-100 px-3 py-2 dark:border-zinc-800">
        <span className="size-2.5 rounded-full bg-zinc-200 dark:bg-zinc-700" />
        <span className="size-2.5 rounded-full bg-zinc-200 dark:bg-zinc-700" />
        <span className="size-2.5 rounded-full bg-zinc-200 dark:bg-zinc-700" />
        <span className="ml-2 truncate text-[11.5px] font-medium text-zinc-500">How does login with JWT work?</span>
      </div>
      <div className="relative aspect-[16/10] bg-[radial-gradient(circle,rgb(0_0_0_/_0.06)_1px,transparent_1px)] bg-[size:16px_16px] dark:bg-[radial-gradient(circle,rgb(255_255_255_/_0.06)_1px,transparent_1px)]">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
          {EDGES.map((e, i) => {
            const a = centre(e.from);
            const b = centre(e.to);
            const on = s.edge === i;
            return (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                vectorEffect="non-scaling-stroke"
                className={clsx(
                  "transition-all duration-500",
                  on
                    ? "stroke-indigo-500 [stroke-dasharray:6_5] [animation:edge-flow_0.8s_linear_infinite]"
                    : "stroke-zinc-300 dark:stroke-zinc-700",
                )}
                strokeWidth={on ? 2.5 : 1.5}
              />
            );
          })}
        </svg>
        {NODES.map((n) => {
          const on = (s.nodes as readonly string[]).includes(n.id);
          return (
            <div
              key={n.id}
              style={{ left: `${n.x}%`, top: `${n.y}%`, width: "38%" }}
              className={clsx(
                "absolute rounded-xl border bg-white px-3 py-2 transition-all duration-500 dark:bg-zinc-900",
                on
                  ? "border-indigo-400 opacity-100 shadow-lg shadow-indigo-500/15 ring-4 ring-indigo-500/10"
                  : "border-zinc-200 opacity-40 dark:border-zinc-700",
              )}
            >
              <p className="text-[12.5px] font-semibold">{n.label}</p>
              <p className="truncate font-mono text-[10.5px] text-zinc-500">{n.sub}</p>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-3 border-t border-zinc-100 px-3 py-2.5 dark:border-zinc-800">
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setPlaying((p) => !p)}
          className="grid size-7 shrink-0 place-items-center rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
        >
          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </button>
        <p
          key={step}
          className="min-w-0 flex-1 animate-[fade-up_0.4s_ease-out] text-[12.5px] leading-snug text-zinc-700 dark:text-zinc-300"
        >
          <span className="mr-1.5 font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
            {step + 1}/{STEPS.length}
          </span>
          {s.text}
        </p>
      </div>
    </div>
  );
}
