"use client";

import { ExternalLink, KeyRound, ShieldCheck, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export const KEY_STORAGE = "flow:api-key";

export function readKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

/** Native <dialog> for the visitor's own AI provider key (Groq). Stored only in this browser. */
export function ApiKeyDialog({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (key: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState("");

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setValue(readKey());
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  const save = (key: string) => {
    try {
      if (key) localStorage.setItem(KEY_STORAGE, key);
      else localStorage.removeItem(KEY_STORAGE);
    } catch {}
    onSaved(key);
    onClose();
  };

  const looksValid = /^gsk_\w{20,}$/.test(value.trim());

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(440px,calc(100vw-2rem))] rounded-2xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/40 backdrop:backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
    >
      <form
        method="dialog"
        className="p-5"
        onSubmit={(e) => {
          e.preventDefault();
          save(value.trim());
        }}
      >
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <KeyRound className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold">Use your own API key</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">
              Optional. The free trial works without a key. Add your own
              provider key to skip the daily limit.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-7 place-items-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="size-4" />
          </button>
        </div>

        <label
          className="mt-4 block text-[12px] font-medium text-zinc-600 dark:text-zinc-400"
          htmlFor="api-key"
        >
          Groq API key
        </label>
        <input
          id="api-key"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="gsk_…"
          className="mt-1 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-[13px] outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:border-zinc-700 dark:bg-zinc-950"
        />
        <a
          href="https://console.groq.com/keys"
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-[12px] text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Get a free key from Groq <ExternalLink className="size-3" />
        </a>

        <p className="mt-4 flex items-start gap-2 rounded-lg bg-zinc-50 p-3 text-[12px] leading-relaxed text-zinc-600 dark:bg-zinc-950 dark:text-zinc-400">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
          Saved only in this browser. It is sent with each request to this
          app&apos;s server, which passes it to your provider and never stores
          it.
        </p>

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => save("")}
            className="text-[12.5px] text-zinc-500 hover:text-red-600"
          >
            Remove key
          </button>
          <button
            type="submit"
            disabled={!looksValid}
            className="btn-brand rounded-lg px-4 py-2 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-40"
          >
            Save key
          </button>
        </div>
      </form>
    </dialog>
  );
}
