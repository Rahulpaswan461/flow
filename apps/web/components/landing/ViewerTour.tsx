"use client";

import clsx from "clsx";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useInView, useOnScreen, useReducedMotion } from "./motion";

/** A real screenshot of the player with pulsing hotspots, so visitors see what they will get. */
const SPOTS = [
  {
    x: 31,
    y: 50,
    title: "A map of only what matters",
    body: "Four to eight parts, connected in the order things happen. The parts in play light up, the rest fade back.",
  },
  {
    x: 37.5,
    y: 94.5,
    title: "Play it like a short lesson",
    body: "Press play or use the arrow keys. Each stop explains one thing that happens, and the camera follows.",
  },
  {
    x: 81,
    y: 15,
    title: "The why, in plain words",
    body: "Every stop says what happens, and the sentence that explains why is highlighted.",
  },
  {
    x: 74,
    y: 38,
    title: "Watch the values change",
    body: "Arrays, pointers and variables update at every stop, with the old value still shown.",
  },
  {
    x: 81,
    y: 86,
    title: "The real code, right there",
    body: "The exact lines running at this stop are highlighted. Click any part of the map to read its code or notes.",
  },
  {
    x: 85.5,
    y: 3.2,
    title: "Predict mode",
    body: "Guess what happens next before it plays. You get a score and a recap at the end.",
  },
];

export function ViewerTour({ onOpen }: { onOpen: () => void }) {
  const reduced = useReducedMotion();
  const [inViewRef, seen] = useInView<HTMLDivElement>(0.3);
  const [screenRef, onScreen] = useOnScreen<HTMLDivElement>();
  const [active, setActive] = useState(0);
  const [hold, setHold] = useState(false);

  useEffect(() => {
    if (!seen || !onScreen || hold || reduced) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % SPOTS.length), 3600);
    return () => clearTimeout(t);
  }, [seen, onScreen, hold, reduced, active]);

  const spot = SPOTS[active]!;
  const cardLeft = spot.x > 55;
  const cardAbove = spot.y > 70;

  return (
    <div ref={screenRef}>
      <div
        ref={inViewRef}
        className="relative"
        onMouseLeave={() => setHold(false)}
      >
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-[0_40px_100px_-30px_rgb(79_70_229_/_0.55)] dark:border-white/10">
          <div
            className="flex h-8 items-center gap-1.5 border-b border-zinc-200 bg-zinc-100 px-3 dark:border-zinc-800 dark:bg-zinc-900"
            aria-hidden
          >
            <span className="size-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            <span className="size-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            <span className="size-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            <span className="ml-3 truncate text-[12px] text-zinc-500">
              The player, at stop 4 of the Two Sum walkthrough
            </span>
          </div>
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/tour-light.webp"
              alt="The Flow player: a map of the algorithm on the left, the explanation, live values and code on the right"
              className="hidden w-full [html:not(.dark)_&]:block"
              width={1440}
              height={900}
              loading="lazy"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/tour-dark.webp"
              alt=""
              className="block w-full [html:not(.dark)_&]:hidden"
              width={1440}
              height={900}
              loading="lazy"
            />

            {SPOTS.map((p, i) => (
              <button
                key={p.title}
                type="button"
                onClick={() => {
                  setActive(i);
                  setHold(true);
                }}
                onMouseEnter={() => {
                  setActive(i);
                  setHold(true);
                }}
                aria-label={p.title}
                aria-pressed={i === active}
                className={clsx(
                  "absolute z-10 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center transition-all duration-500",
                  seen ? "scale-100 opacity-100" : "scale-0 opacity-0",
                )}
                style={{
                  left: `${p.x}%`,
                  top: `${p.y}%`,
                  transitionDelay: seen ? `${i * 90}ms` : "0ms",
                }}
              >
                {i === active && (
                  <span
                    className="ping-ring absolute inset-0 rounded-full bg-signal"
                    aria-hidden
                  />
                )}
                <span
                  className={clsx(
                    "relative grid size-7 place-items-center rounded-full border-[3px] max-sm:size-5 text-[18px] leading-none font-semibold transition-all",
                    i === active
                      ? "scale-110 border-white bg-indigo-600 text-white shadow-lg"
                      : "border-white bg-zinc-900/80 text-white shadow-md hover:bg-indigo-600",
                  )}
                  aria-hidden
                >
                  <Plus className="size-4" strokeWidth={3} />
                </span>
              </button>
            ))}

            {/* Callout next to the active hotspot (desktop) */}
            <div
              key={active}
              className="bubble-in pointer-events-none absolute z-20 hidden w-[300px] rounded-xl border border-zinc-200 bg-white p-4 text-zinc-900 shadow-[0_1px_2px_rgb(16_24_40_/_0.04),0_24px_48px_-16px_rgb(16_24_40_/_0.25)] md:block dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              style={{
                left: cardLeft ? undefined : `calc(${spot.x}% + 26px)`,
                right: cardLeft ? `calc(${100 - spot.x}% + 26px)` : undefined,
                top: cardAbove ? undefined : `calc(${spot.y}% - 18px)`,
                bottom: cardAbove ? `calc(${100 - spot.y}% - 18px)` : undefined,
                opacity: seen ? 1 : 0,
              }}
            >
              <p className="text-[16px] font-semibold">{spot.title}</p>
              <p className="mt-1 text-[14px] leading-[1.5] text-zinc-600 dark:text-zinc-400">
                {spot.body}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Selector row: also the text version on small screens */}
      <ol className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {SPOTS.map((p, i) => (
          <li key={p.title}>
            <button
              type="button"
              onClick={() => {
                setActive(i);
                setHold(true);
              }}
              className={clsx(
                "w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors",
                i === active
                  ? "border-indigo-600/40 bg-indigo-50 dark:border-indigo-400/40 dark:bg-indigo-500/10"
                  : "border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-900",
              )}
            >
              <span className="flex items-center gap-2.5 text-[14.5px] font-semibold">
                <span
                  className={clsx(
                    "size-2.5 shrink-0 rounded-full",
                    i === active
                      ? "bg-indigo-600"
                      : "bg-zinc-300 dark:bg-zinc-700",
                  )}
                />
                {p.title}
              </span>
              <span
                className={clsx(
                  "mt-1 block text-[14px] leading-[1.5] text-zinc-600 md:hidden dark:text-zinc-400",
                  i !== active && "hidden",
                )}
              >
                {p.body}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={onOpen}
        className="mt-6 text-[16px] font-semibold text-indigo-600 underline decoration-indigo-600/30 decoration-2 underline-offset-[6px] hover:decoration-indigo-600 dark:text-indigo-400"
      >
        Try this exact walkthrough yourself
      </button>
    </div>
  );
}
