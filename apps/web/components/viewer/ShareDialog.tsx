"use client";

import type { Diagram } from "@flow-diagram/schema";
import clsx from "clsx";
import { AlertTriangle, Check, Copy, Download, FileJson, Link2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildShareUrl, downloadJson, LONG_LINK_THRESHOLD } from "@/lib/share";

interface ShareDialogProps {
  open: boolean;
  onClose: () => void;
  diagram: Diagram;
  path: string[];
  stepIndex: number;
}

type Tab = "link" | "json";

/** Native <dialog>: focus trap, Esc and inert background come for free. */
export function ShareDialog({ open, onClose, diagram, path, stepIndex }: ShareDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>("link");
  const [includeView, setIncludeView] = useState(true);
  const [copied, setCopied] = useState<Tab | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      setOrigin(window.location.origin);
      el.showModal();
    } else if (!open && el.open) el.close();
  }, [open]);

  const url = useMemo(
    () =>
      origin
        ? buildShareUrl({ diagram, path: includeView ? path : [], step: includeView ? stepIndex : -1 }, origin)
        : "",
    [origin, diagram, path, stepIndex, includeView],
  );
  const json = useMemo(() => JSON.stringify(diagram, null, 2), [diagram]);

  const copy = async (what: Tab) => {
    await navigator.clipboard.writeText(what === "link" ? url : json);
    setCopied(what);
    setTimeout(() => setCopied(null), 1600);
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(560px,calc(100vw-2rem))] rounded-2xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/40 backdrop:backdrop-blur-[2px] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
      aria-labelledby="share-title"
    >
      <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
        <h2 id="share-title" className="text-[15px] font-semibold">
          Share or export
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid size-7 place-items-center rounded-md text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="px-5 pt-4">
        <div role="tablist" className="inline-flex rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
          {(
            [
              ["link", "Link", Link2],
              ["json", "JSON", FileJson],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={clsx(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[12.5px] font-medium transition",
                tab === id
                  ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
              )}
            >
              <Icon className="size-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "link" ? (
        <div className="space-y-3 px-5 pt-4 pb-5">
          <p className="text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">
            The whole diagram is compressed into the link itself. Nothing is uploaded, and anyone with the link sees
            exactly this diagram.
          </p>
          <div className="flex gap-2">
            <input
              readOnly
              value={url}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Share link"
              className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-[12px] text-zinc-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
            />
            <PrimaryButton onClick={() => void copy("link")}>
              {copied === "link" ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied === "link" ? "Copied" : "Copy"}
            </PrimaryButton>
          </div>
          <div className="flex items-center justify-between gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] text-zinc-600 dark:text-zinc-400">
              <input
                type="checkbox"
                checked={includeView}
                onChange={(e) => setIncludeView(e.target.checked)}
                className="size-3.5 accent-indigo-600"
              />
              Open at the current level and step
            </label>
            <span className="font-mono text-[11px] text-zinc-400 tabular-nums">{url.length.toLocaleString()} chars</span>
          </div>
          {url.length > LONG_LINK_THRESHOLD && (
            <p className="flex items-start gap-2 rounded-lg border border-amber-300/60 bg-amber-50 px-3 py-2 text-[12px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <AlertTriangle className="mt-px size-3.5 shrink-0" />
              This link is long. Some chat apps cut links off; if it breaks, share the JSON file instead.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3 px-5 pt-4 pb-5">
          <pre className="max-h-72 overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11.5px] leading-relaxed text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
            {json}
          </pre>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] text-zinc-500">Valid against schema v{diagram.schemaVersion}. Re-open it with “Open JSON”.</span>
            <div className="flex gap-2">
              <SecondaryButton onClick={() => void copy("json")}>
                {copied === "json" ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copied === "json" ? "Copied" : "Copy"}
              </SecondaryButton>
              <PrimaryButton onClick={() => downloadJson(diagram)}>
                <Download className="size-4" />
                Download
              </PrimaryButton>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}

function PrimaryButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-[12.5px] font-medium text-white transition hover:bg-zinc-700 active:scale-[0.98] dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
    >
      {children}
    </button>
  );
}

function SecondaryButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-[12.5px] font-medium transition hover:bg-zinc-50 active:scale-[0.98] dark:border-zinc-700 dark:hover:bg-zinc-800"
    >
      {children}
    </button>
  );
}
