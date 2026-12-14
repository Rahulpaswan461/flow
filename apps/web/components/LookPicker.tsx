"use client";

import clsx from "clsx";
import { Palette, X } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Temporary: switch between the four candidate looks to choose one.
 * Remove this component (and the unused fonts in layout.tsx) once a look is picked.
 */
export const LOOKS = [
  { id: "transit", name: "Transit map", swatch: ["#f5f7f8", "#1450f0", "#ffc531"], note: "Road-sign type, route blue, yellow marker" },
  { id: "chalk", name: "Chalkboard", swatch: ["#18302a", "#8fd0ff", "#f6d55c"], note: "A classroom board, hand-written headings" },
  { id: "notebook", name: "Field notebook", swatch: ["#f4f6ef", "#0f766c", "#ff6fb1"], note: "Graph paper, teal ink, pink highlighter" },
  { id: "level", name: "Level map", swatch: ["#f6f4ff", "#6a2ef5", "#ffb21e"], note: "A game map: rounded, violet, gold coins" },
] as const;

type LookId = (typeof LOOKS)[number]["id"];

export function LookPicker() {
  const [look, setLook] = useState<LookId>("transit");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setLook((document.documentElement.dataset.look as LookId) ?? "transit");
  }, []);

  const choose = (id: LookId) => {
    const el = document.documentElement;
    const wasChalk = el.dataset.look === "chalk";
    el.dataset.look = id;
    try {
      localStorage.setItem("flow:look", id);
    } catch {}
    if (id === "chalk") el.classList.add("dark");
    else if (wasChalk) {
      let t: string | null = null;
      try {
        t = localStorage.getItem("theme");
      } catch {}
      el.classList.toggle("dark", t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
    }
    setLook(id);
    window.dispatchEvent(new Event("flow:look"));
  };

  return (
    <div className="fixed right-4 bottom-4 z-50 font-sans">
      {open ? (
        <div className="w-[290px] rounded-xl border-2 border-zinc-900 bg-white p-3 shadow-[6px_6px_0_0_var(--color-indigo-600)] dark:border-zinc-500 dark:bg-zinc-900">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[14px] font-bold">Try a look</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid size-7 place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
              <X className="size-4" />
            </button>
          </div>
          <ul className="space-y-1">
            {LOOKS.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => choose(l.id)}
                  aria-pressed={look === l.id}
                  className={clsx(
                    "flex w-full items-center gap-3 rounded-lg border-2 px-2.5 py-2 text-left transition",
                    look === l.id ? "border-zinc-900 dark:border-zinc-200" : "border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800",
                  )}
                >
                  <span className="flex shrink-0 overflow-hidden rounded-md border border-zinc-300 dark:border-zinc-600" aria-hidden>
                    {l.swatch.map((c) => (
                      <span key={c} className="h-7 w-3.5" style={{ background: c }} />
                    ))}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold">{l.name}</span>
                    <span className="block text-[12px] leading-snug text-zinc-500">{l.note}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border-2 border-zinc-900 bg-white px-3.5 py-2 text-[13.5px] font-semibold shadow-[4px_4px_0_0_var(--color-indigo-600)] dark:border-zinc-500 dark:bg-zinc-900"
        >
          <Palette className="size-4" /> Look: {LOOKS.find((l) => l.id === look)?.name}
        </button>
      )}
    </div>
  );
}
