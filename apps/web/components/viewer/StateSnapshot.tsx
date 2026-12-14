"use client";

import type { JsonValue } from "@flow-diagram/schema";
import clsx from "clsx";
import { type ArrayView, arrayViews, sparklinePoints } from "@/lib/learn";

interface StateSnapshotProps {
  state: Record<string, JsonValue>;
  changed: Set<string>;
  /** Numeric history per key up to this step, for trend lines. */
  series?: Map<string, number[]>;
  /** Values from the previous step, shown as "was …" on changed keys. */
  previous?: Record<string, JsonValue> | undefined;
}

/**
 * The live "variables" panel. Arrays are drawn as cells with their pointers
 * underneath (left, right, i, mid…), numbers get a trend line, and anything
 * that changed this step flashes and shows its old value.
 */
export function StateSnapshot({ state, changed, series, previous }: StateSnapshotProps) {
  const entries = Object.entries(state);
  if (entries.length === 0) return null;
  const { arrays, pointerKeys } = arrayViews(state);
  const arrayKeys = new Set(arrays.map((a) => a.key));
  const rest = entries.filter(([k]) => !arrayKeys.has(k));

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900">
        <span className="text-[11px] font-semibold text-zinc-500">Live state</span>
        {changed.size > 0 && (
          <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
            <span className="size-1.5 rounded-full bg-amber-500" /> {changed.size} changed
          </span>
        )}
      </div>

      {arrays.map((a) => (
        <ArrayCells key={a.key} view={a} changed={changed.has(a.key)} pointersChanged={[...pointerKeys].some((k) => changed.has(k))} />
      ))}

      {rest.length > 0 && (
        <dl className="divide-y divide-zinc-100 font-mono text-[12.5px] dark:divide-zinc-800/70">
          {rest.map(([key, value]) => {
            const isChanged = changed.has(key);
            const trend = series?.get(key);
            const prev = isChanged && previous && key in previous ? previous[key] : undefined;
            // Old values only for simple values; for objects the new value already tells the story.
            const was = prev !== undefined && (prev === null || typeof prev !== "object") && !isPlaceholder(prev) ? prev : undefined;
            return (
              <div
                key={key}
                className={clsx(
                  "grid grid-cols-[minmax(84px,auto)_1fr_auto] items-center gap-3 px-3 py-1.5",
                  isChanged && "state-flash",
                )}
              >
                <dt className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                  {isChanged && <span className="size-1.5 shrink-0 rounded-full bg-amber-500" aria-label="changed" />}
                  {key}
                  {pointerKeys.has(key) && <span className="rounded bg-indigo-500/10 px-1 text-[10px] text-indigo-600 dark:text-indigo-300">ptr</span>}
                </dt>
                <dd className="min-w-0 break-words whitespace-pre-wrap">
                  <span key={JSON.stringify(value)} className={clsx("inline-block", isChanged && "value-pop")}>
                    <Value value={value} />
                  </span>
                  {was !== undefined && (
                    <span className="ml-2 text-[11px] text-zinc-400 line-through decoration-zinc-400/60">
                      <Value value={was} plain />
                    </span>
                  )}
                </dd>
                {trend && trend.length >= 2 && new Set(trend).size > 1 ? <Sparkline values={trend} /> : <span />}
              </div>
            );
          })}
        </dl>
      )}
    </div>
  );
}

function ArrayCells({ view, changed, pointersChanged }: { view: ArrayView; changed: boolean; pointersChanged: boolean }) {
  const hasPointers = view.pointers.size > 0;
  return (
    <div className={clsx("border-b border-zinc-100 px-3 pt-2.5 pb-3 last:border-b-0 dark:border-zinc-800/70", changed && "state-flash")}>
      <div className="mb-1.5 font-mono text-[12px] text-zinc-500 dark:text-zinc-400">{view.key}</div>
      <div className="overflow-x-auto pb-1">
        <div className="inline-grid auto-cols-[minmax(38px,auto)] grid-flow-col gap-1" role="list" aria-label={`${view.key} array`}>
          {view.items.map((item, i) => {
            const ptrs = view.pointers.get(i);
            return (
              <div key={i} role="listitem" className="flex flex-col items-center gap-1">
                <span className="font-mono text-[9.5px] text-zinc-400 tabular-nums">{i}</span>
                <span
                  className={clsx(
                    "grid h-9 min-w-[38px] place-items-center rounded-lg border px-1.5 font-mono text-[13px] tabular-nums transition-colors duration-300",
                    ptrs
                      ? "border-indigo-400 bg-indigo-50 font-semibold text-indigo-800 shadow-[0_0_0_3px] shadow-indigo-500/15 dark:border-indigo-400/70 dark:bg-indigo-500/15 dark:text-indigo-100"
                      : "border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300",
                  )}
                >
                  {item === null ? "∅" : String(item)}
                </span>
                {hasPointers && (
                  <span className={clsx("flex min-h-[28px] flex-col items-center", pointersChanged && ptrs && "pointer-in")}>
                    {ptrs && (
                      <>
                        <span className="text-[10px] leading-none text-indigo-500">▲</span>
                        <span className="font-mono text-[10.5px] leading-tight font-semibold text-indigo-600 dark:text-indigo-300">{ptrs.join(", ")}</span>
                      </>
                    )}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const w = 44;
  const h = 16;
  const pts = sparklinePoints(values, w, h);
  const last = pts.split(" ").at(-1)?.split(",").map(Number) ?? [w, h / 2];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible text-indigo-500" aria-hidden>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" opacity={0.7} />
      <circle cx={last[0]} cy={last[1]} r={2.25} fill="currentColor" />
    </svg>
  );
}

/** "–", "-", "?" and "" mean "not set yet". */
const isPlaceholder = (v: JsonValue) => typeof v === "string" && /^\s*[-–—?]?\s*$/.test(v);

function Value({ value, plain }: { value: JsonValue; plain?: boolean }) {
  if (isPlaceholder(value)) return <span className="text-zinc-400" aria-label="not set yet">–</span>;
  if (plain) return <>{typeof value === "string" ? `"${value}"` : JSON.stringify(value)}</>;
  if (value === null) return <span className="text-zinc-400 italic">null</span>;
  if (typeof value === "string") return <span className="text-emerald-700 dark:text-emerald-400">&quot;{value}&quot;</span>;
  if (typeof value === "number") return <span className="text-sky-700 dark:text-sky-400">{value}</span>;
  if (typeof value === "boolean") return <span className="text-violet-700 dark:text-violet-400">{String(value)}</span>;
  if (!Array.isArray(value) && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length > 0 && entries.length <= 12) {
      return (
        <span className="inline-flex flex-wrap gap-1">
          {entries.map(([k, v]) => (
            <span key={k} className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-px text-[11.5px] dark:border-zinc-700 dark:bg-zinc-900">
              <span className="text-zinc-500">{k}</span>
              <span className="text-zinc-400">→</span>
              <Value value={v} plain />
            </span>
          ))}
        </span>
      );
    }
  }
  return <span className="text-zinc-700 dark:text-zinc-300">{JSON.stringify(value, null, 1).replace(/\n\s*/g, " ")}</span>;
}
