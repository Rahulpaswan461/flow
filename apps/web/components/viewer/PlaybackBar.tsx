"use client";

import type { DiagramStep } from "@flow-diagram/schema";
import clsx from "clsx";
import { Brain, Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { useRef, useState } from "react";
import { stepDurationMs } from "@/lib/diagram";

interface PlaybackBarProps {
  steps: readonly DiagramStep[];
  /** -1 = overview (nothing highlighted). */
  index: number;
  playing: boolean;
  /** Predict mode is on: mark steps and show the badge. */
  predict?: boolean;
  onIndexChange: (index: number) => void;
  /** Drag-scrub straight to a step (skips Predict questions). Defaults to onIndexChange. */
  onScrub?: (index: number) => void;
  onTogglePlay: () => void;
}

/** Floating, Scrimba-style transport. Keyboard (handled in Viewer): ← → Space. */
export function PlaybackBar({ steps, index, playing, predict = false, onIndexChange, onScrub, onTogglePlay }: PlaybackBarProps) {
  const [hover, setHover] = useState<number | null>(null);
  const track = useRef<HTMLOListElement>(null);
  const drag = useRef<{ x: number; active: boolean; last: number } | null>(null);

  const indexAt = (clientX: number) => {
    const el = track.current;
    if (!el || steps.length === 0) return -1;
    const r = el.getBoundingClientRect();
    const t = Math.min(0.999, Math.max(0, (clientX - r.left) / r.width));
    return Math.floor(t * steps.length);
  };

  if (steps.length === 0) {
    return (
      <div className="pointer-events-auto rounded-full border border-zinc-200 bg-white/90 px-4 py-2 text-xs text-zinc-500 shadow-lg backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
        This level has no walkthrough steps. Click nodes to explore.
      </div>
    );
  }

  const atEnd = index >= steps.length - 1;
  const current = steps[index];

  return (
    <div
      role="toolbar"
      aria-label="Step playback"
      className="pointer-events-auto flex w-[min(680px,calc(100%-1.5rem))] items-center gap-2 rounded-2xl border border-zinc-300 bg-white/95 p-2 shadow-[0_12px_32px_-14px_rgb(22_32_43_/_0.35)] backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/90 dark:shadow-[0_8px_30px_-6px_rgb(0_0_0_/_0.6)]"
    >
      <TransportButton label="Previous step (←)" disabled={index < 0} onClick={() => onIndexChange(index - 1)}>
        <SkipBack className="size-4" />
      </TransportButton>
      <button
        type="button"
        onClick={onTogglePlay}
        aria-label={playing ? "Pause (Space)" : atEnd ? "Replay (Space)" : "Play (Space)"}
        title={playing ? "Pause (Space)" : atEnd ? "Replay (Space)" : "Play (Space)"}
        className="grid size-10 shrink-0 place-items-center btn-brand rounded-full active:scale-95 "
      >
        {playing ? <Pause className="size-4" fill="currentColor" /> : atEnd ? <RotateCcw className="size-4" /> : <Play className="size-4 translate-x-px" fill="currentColor" />}
      </button>
      <TransportButton label="Next step (→)" disabled={atEnd} onClick={() => onIndexChange(index + 1)}>
        <SkipForward className="size-4" />
      </TransportButton>

      <div className="flex min-w-0 flex-1 flex-col gap-1 px-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[13px] font-semibold text-zinc-800 dark:text-zinc-200">
            {current ? current.title ?? `Step ${current.stepNumber}` : "Overview"}
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-[12px] font-medium text-zinc-500 tabular-nums">
            {predict && (
              <span className="inline-flex items-center gap-1 rounded bg-violet-500/10 px-1 py-px font-sans text-[10.5px] font-medium text-violet-600 dark:text-violet-300">
                <Brain className="size-3" /> Predict
              </span>
            )}
            {index >= 0 ? `Stop ${index + 1} of ${steps.length}` : `${steps.length} stops`}
          </span>
        </div>
        <ol
          ref={track}
          className="relative flex h-6 touch-none items-center"
          aria-label="Steps (drag to scrub)"
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, active: false, last: index };
          }}
          onPointerMove={(e) => {
            const i = indexAt(e.clientX);
            setHover(i);
            const d = drag.current;
            if (!d || e.buttons === 0) return;
            if (!d.active && Math.abs(e.clientX - d.x) > 4) {
              d.active = true;
              track.current?.setPointerCapture(e.pointerId);
            }
            if (d.active && i !== d.last) {
              d.last = i;
              (onScrub ?? onIndexChange)(i);
            }
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerLeave={() => setHover(null)}
          onClickCapture={(e) => {
            // A drag ends with a click; don't let it toggle the step it ended on.
            if (drag.current?.active) e.stopPropagation();
          }}
        >
          {hover !== null && steps[hover] && <StepPreview step={steps[hover]} index={hover} total={steps.length} />}
          {steps.map((step, i) => (
            <li key={step.stepNumber} className="relative flex h-full flex-1 items-center">
              {/* The line between stops: blue behind you, grey ahead, filling as the current stop plays. */}
              <span aria-hidden className={clsx("absolute inset-x-0 h-1.5", i === 0 && "left-1/2", i === steps.length - 1 && "right-1/2", i < index ? "bg-indigo-600 dark:bg-indigo-400" : "bg-rail dark:bg-zinc-700")}>
                {i === index && playing && i < steps.length - 1 && (
                  <span
                    key={`${i}-playing`}
                    className="step-progress absolute inset-y-0 left-1/2 w-1/2 bg-indigo-600 dark:bg-indigo-400"
                    style={{ "--step-duration": `${stepDurationMs(step)}ms` } as React.CSSProperties}
                  />
                )}
              </span>
              <button
                type="button"
                onClick={() => onIndexChange(i === index ? -1 : i)}
                aria-label={`Go to step ${step.stepNumber}`}
                aria-current={i === index ? "step" : undefined}
                className="group relative z-[1] mx-auto grid size-6 place-items-center rounded-full"
              >
                <span
                  className={clsx(
                    "block rounded-full transition-all duration-300 group-hover:scale-110",
                    i === index
                      ? "size-[18px] border-[4px] border-indigo-600 bg-white shadow-[0_0_0_4px_rgb(68_76_231_/_0.18)] dark:border-indigo-400 dark:bg-zinc-950"
                      : i < index
                        ? "size-3 border-[3px] border-indigo-600 bg-white dark:border-indigo-400 dark:bg-zinc-900"
                        : "size-3 border-[3px] border-rail bg-white dark:border-zinc-800 dark:bg-zinc-900",
                  )}
                />
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function StepPreview({ step, index, total }: { step: DiagramStep; index: number; total: number }) {
  const left = `${((index + 0.5) / total) * 100}%`;
  return (
    <div
      className="pointer-events-none absolute bottom-[calc(100%+12px)] z-20 w-64 -translate-x-1/2 rounded-xl border border-zinc-200 bg-white p-3 text-left shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
      style={{ left: `clamp(8rem, ${left}, calc(100% - 8rem))` }}
      role="tooltip"
    >
      <div className="mb-1 flex items-center gap-2">
        <span className="bg-brand rounded px-1.5 text-[11.5px] font-semibold text-white tabular-nums">{step.stepNumber}</span>
        <span className="truncate text-[12.5px] font-semibold">{step.title ?? `Step ${step.stepNumber}`}</span>
      </div>
      <p className="line-clamp-3 text-[12px] leading-snug text-zinc-600 dark:text-zinc-400">{step.narration}</p>
    </div>
  );
}

function TransportButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid size-9 shrink-0 place-items-center rounded-xl text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 active:scale-95 disabled:pointer-events-none disabled:opacity-35 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
    >
      {children}
    </button>
  );
}
