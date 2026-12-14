"use client";

import { type Diagram, levelDepth, repairDiagram } from "@flow-diagram/schema";
import clsx from "clsx";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Upload,
  Wrench,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

const DRAFT_KEY = "flow:draft";

type Validation =
  | { state: "empty" }
  | { state: "syntax"; message: string }
  | {
      state: "invalid";
      issues: { path: string; message: string }[];
      fixes: string[];
    }
  | { state: "valid"; diagram: Diagram; fixes: string[] };

/** Validate editor text: JSON syntax first, then the schema with safe repairs. */
function check(text: string): Validation {
  if (!text.trim()) return { state: "empty" };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    return { state: "syntax", message: (err as Error).message };
  }
  // Accept a share envelope or `{ diagram: … }` wrapper as well as a bare diagram.
  if (raw && typeof raw === "object" && "diagram" in raw && !("nodes" in raw))
    raw = (raw as { diagram: unknown }).diagram;
  const r = repairDiagram(raw);
  return r.success
    ? { state: "valid", diagram: r.data, fixes: r.fixes }
    : { state: "invalid", issues: r.issues, fixes: r.fixes };
}

export function stats(d: Diagram) {
  const count = (l: { nodes: { subDiagram?: unknown }[] }): number =>
    l.nodes.reduce(
      (n, node) =>
        n + 1 + (node.subDiagram ? count(node.subDiagram as typeof l) : 0),
      0,
    );
  const depth = levelDepth(d);
  return `${count(d)} parts, ${d.steps.length} steps${depth > 1 ? `, ${depth} levels` : ""}`;
}

/** Paste, drop or upload diagram JSON; validated and auto-repaired live. */
export function JsonEditor({
  value,
  onChange,
  onLaunch,
  launching,
}: {
  value: string;
  onChange: (v: string) => void;
  onLaunch: (d: Diagram) => void;
  launching: boolean;
}) {
  const text = value;
  const setText = onChange;
  const [debounced, setDebounced] = useState(text);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);

  // Restore and persist the draft locally (never sent anywhere).
  useEffect(() => {
    const saved = localStorage.getItem(DRAFT_KEY);
    if (saved && !text) {
      setText(saved);
      setDebounced(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(text);
      try {
        if (text.trim()) localStorage.setItem(DRAFT_KEY, text);
        else localStorage.removeItem(DRAFT_KEY);
      } catch {}
    }, 250);
    return () => clearTimeout(t);
  }, [text]);

  const result = useMemo(() => check(debounced), [debounced]);
  const pending = text !== debounced;
  const launch = onLaunch;

  const loadText = (v: string) => {
    setText(v);
    setDebounced(v);
    editor.current?.focus();
  };

  const readFile = async (file: File) => {
    if (file.size > 2_000_000)
      return loadText(
        `// ${file.name} is larger than 2 MB; that is too big for a diagram.`,
      );
    loadText(await file.text());
  };

  const format = () => {
    try {
      loadText(JSON.stringify(JSON.parse(text), null, 2));
    } catch {}
  };

  return (
    <div className="flex flex-col">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[12.5px] text-zinc-500">
          Paste JSON from the MCP server or any AI, or drop a .json file.
        </p>
        <div className="flex gap-1">
          <EditorButton onClick={() => fileInput.current?.click()}>
            <Upload className="size-3.5" /> Upload
          </EditorButton>
          <EditorButton
            onClick={format}
            disabled={result.state === "syntax" || result.state === "empty"}
          >
            Format
          </EditorButton>
          <EditorButton onClick={() => loadText("")} disabled={!text}>
            Clear
          </EditorButton>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void readFile(f);
            e.target.value = "";
          }}
        />
      </div>

      <div
        className={clsx(
          "relative flex flex-1 flex-col overflow-hidden rounded-xl border bg-white shadow-[0_1px_2px_rgb(0_0_0_/_0.04)] transition dark:bg-zinc-900",
          dragging
            ? "border-indigo-400 ring-4 ring-indigo-500/15"
            : "border-zinc-200 focus-within:border-zinc-300 dark:border-zinc-800 dark:focus-within:border-zinc-700",
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files[0];
          if (f) void readFile(f);
        }}
      >
        <textarea
          ref={editor}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (
              (e.metaKey || e.ctrlKey) &&
              e.key === "Enter" &&
              result.state === "valid"
            ) {
              e.preventDefault();
              launch(result.diagram);
            }
          }}
          spellCheck={false}
          aria-label="Diagram JSON"
          placeholder={
            '{\n  "schemaVersion": "1.0",\n  "meta": { "title": "…", "summary": "…", "domainTag": "…", "diagramType": "flowchart" },\n  "nodes": [ … ],\n  "edges": [ … ],\n  "steps": [ … ]\n}\n\nPaste JSON here, drop a .json file, or click “Edit JSON” on a template.'
          }
          className="min-h-[260px] flex-1 resize-none bg-transparent p-4 font-mono text-[12.5px] leading-relaxed text-zinc-800 outline-none placeholder:text-zinc-400 dark:text-zinc-200 dark:placeholder:text-zinc-600"
        />
        {dragging && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-indigo-50/80 text-[13px] font-medium text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200">
            Drop the .json file to load it
          </div>
        )}
        <StatusBar result={result} pending={pending} />
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-[12px] text-zinc-500">
          <kbd className="rounded border border-zinc-200 px-1 font-mono text-[10.5px] dark:border-zinc-700">
            ⌘/Ctrl
          </kbd>{" "}
          +{" "}
          <kbd className="rounded border border-zinc-200 px-1 font-mono text-[10.5px] dark:border-zinc-700">
            Enter
          </kbd>{" "}
          to open
        </p>
        <button
          type="button"
          disabled={result.state !== "valid" || pending || launching}
          onClick={() => result.state === "valid" && launch(result.diagram)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-[13px] font-medium text-white shadow-sm transition hover:bg-indigo-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {launching ? <Loader2 className="size-4 animate-spin" /> : null}
          Open in viewer <ArrowRight className="size-4" />
        </button>
      </div>
    </div>
  );
}

function EditorButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
    >
      {children}
    </button>
  );
}

function StatusBar({
  result,
  pending,
}: {
  result: Validation;
  pending: boolean;
}) {
  const base = "border-t px-4 py-2.5 text-[12.5px]";
  if (pending) {
    return (
      <div
        className={clsx(
          base,
          "border-zinc-200 text-zinc-400 dark:border-zinc-800",
        )}
      >
        <span className="inline-flex items-center gap-1.5">
          <Loader2 className="size-3.5 animate-spin" /> Checking…
        </span>
      </div>
    );
  }
  switch (result.state) {
    case "empty":
      return (
        <div
          className={clsx(
            base,
            "border-zinc-200 text-zinc-400 dark:border-zinc-800",
          )}
        >
          Validated live against schema v1.0, in your browser.
        </div>
      );
    case "syntax":
      return (
        <div
          role="status"
          className={clsx(
            base,
            "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
          )}
        >
          <span className="inline-flex items-start gap-1.5">
            <XCircle className="mt-0.5 size-3.5 shrink-0" /> Not valid JSON:{" "}
            {result.message}
          </span>
        </div>
      );
    case "invalid":
      return (
        <div
          role="status"
          className={clsx(
            base,
            "max-h-40 overflow-auto border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
          )}
        >
          <p className="inline-flex items-center gap-1.5 font-medium">
            <XCircle className="size-3.5" /> {result.issues.length} problem
            {result.issues.length > 1 ? "s" : ""} to fix
          </p>
          <ul className="mt-1 space-y-0.5 font-mono text-[11.5px]">
            {result.issues.slice(0, 8).map((i, n) => (
              <li key={n}>
                <span className="opacity-70">{i.path}</span> {i.message}
              </li>
            ))}
            {result.issues.length > 8 && (
              <li>…and {result.issues.length - 8} more</li>
            )}
          </ul>
        </div>
      );
    case "valid":
      return (
        <div
          role="status"
          className={clsx(
            base,
            result.fixes.length
              ? "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200"
              : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
          )}
        >
          {result.fixes.length ? (
            <details>
              <summary className="cursor-pointer list-none">
                <span className="inline-flex items-center gap-1.5">
                  <Wrench className="size-3.5" /> Ready after{" "}
                  {result.fixes.length} automatic fix
                  {result.fixes.length > 1 ? "es" : ""} ·{" "}
                  {stats(result.diagram)}{" "}
                  <span className="underline underline-offset-2 opacity-80">
                    see fixes
                  </span>
                </span>
              </summary>
              <ul className="mt-1 max-h-28 list-disc overflow-auto pl-5 font-mono text-[11.5px]">
                {result.fixes.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </details>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5" /> Valid: “
              {result.diagram.meta.title}”, {stats(result.diagram)}
            </span>
          )}
        </div>
      );
  }
}
