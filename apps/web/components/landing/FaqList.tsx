"use client";

import clsx from "clsx";
import type { LucideIcon } from "lucide-react";
import { Plus } from "lucide-react";
import { useId, useState } from "react";

export interface FaqItem {
  q: string;
  a: string;
  icon: LucideIcon;
  /** Optional richer content under the answer (a command, examples, a diagram). */
  extra?: React.ReactNode;
}

/** Accordion with one answer open at a time and a smooth height animation. */
export function FaqList({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState(0);
  const base = useId();

  return (
    <ul className="space-y-3">
      {items.map((f, i) => {
        const on = open === i;
        const btn = `${base}-q${i}`;
        const panel = `${base}-a${i}`;
        return (
          <li
            key={f.q}
            className={clsx(
              "relative overflow-hidden rounded-2xl border bg-white transition-[border-color,box-shadow] duration-300 dark:bg-zinc-900",
              on
                ? "border-indigo-200 shadow-[0_1px_2px_rgb(16_24_40_/_0.04),0_16px_40px_-20px_rgb(79_70_229_/_0.4)] dark:border-indigo-500/30"
                : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700",
            )}
          >
            {/* Accent edge on the open question. */}
            <span
              aria-hidden
              className={clsx(
                "bg-brand absolute inset-y-0 left-0 w-1 origin-top transition-transform duration-300",
                on ? "scale-y-100" : "scale-y-0",
              )}
            />
            <h3>
              <button
                id={btn}
                type="button"
                aria-expanded={on}
                aria-controls={panel}
                onClick={() => setOpen(on ? -1 : i)}
                className="flex w-full items-center gap-4 px-5 py-4 text-left"
              >
                <span
                  className={clsx(
                    "grid size-9 shrink-0 place-items-center rounded-xl transition-colors duration-300",
                    on
                      ? "bg-brand text-white"
                      : "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300",
                  )}
                >
                  <f.icon className="size-[18px]" aria-hidden />
                </span>
                <span className="flex-1 text-[16px] font-semibold tracking-[-0.01em]">
                  {f.q}
                </span>
                <span
                  className={clsx(
                    "grid size-7 shrink-0 place-items-center rounded-full border transition-all duration-300",
                    on
                      ? "rotate-45 border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                      : "border-zinc-200 text-zinc-400 dark:border-zinc-700",
                  )}
                  aria-hidden
                >
                  <Plus className="size-4" />
                </span>
              </button>
            </h3>
            <div
              id={panel}
              role="region"
              aria-labelledby={btn}
              aria-hidden={!on}
              className={clsx(
                "grid transition-[grid-template-rows,opacity] duration-400 ease-snappy",
                on
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden">
                <div
                  key={on ? "open" : "closed"}
                  className={clsx(
                    "pr-6 pb-5 pl-5 sm:pl-[4.25rem]",
                    on && "hiw-in",
                  )}
                >
                  <p className="text-[15px] leading-[1.65] text-zinc-600 dark:text-zinc-400">
                    {f.a}
                  </p>
                  {f.extra && <div className="mt-4">{f.extra}</div>}
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
