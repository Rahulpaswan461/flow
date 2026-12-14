"use client";

import { Keyboard, X } from "lucide-react";
import { useEffect, useRef } from "react";

export const SHORTCUTS: [keys: string[], action: string][] = [
  [["→"], "Next step"],
  [["←"], "Previous step"],
  [["Space"], "Play / pause the walkthrough"],
  [["Esc"], "Close node · leave sub-diagram · back to overview"],
  [["P"], "Predict mode: guess each next step"],
  [["1", "2", "3", "4"], "Answer a Predict question"],
  [["F"], "Fit the diagram to the screen"],
  [["?"], "Show these shortcuts"],
];

export function ShortcutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="shortcuts-title"
      className="m-auto w-[min(380px,calc(100vw-2rem))] rounded-2xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
    >
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h2 id="shortcuts-title" className="inline-flex items-center gap-2 text-[14px] font-semibold">
          <Keyboard className="size-4 text-zinc-400" /> Keyboard shortcuts
        </h2>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-7 place-items-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100">
          <X className="size-4" />
        </button>
      </div>
      <dl className="divide-y divide-zinc-100 px-4 py-1 dark:divide-zinc-800">
        {SHORTCUTS.map(([keys, action]) => (
          <div key={action} className="flex items-center justify-between gap-4 py-2 text-[13px]">
            <dt className="text-zinc-600 dark:text-zinc-400">{action}</dt>
            <dd className="flex shrink-0 gap-1">
              {keys.map((k) => (
                <kbd key={k} className="min-w-6 rounded-md border border-b-2 border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-center font-mono text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {k}
                </kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </dialog>
  );
}
