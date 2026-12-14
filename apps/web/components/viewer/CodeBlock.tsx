"use client";

import type { CodePayload } from "@flow-diagram/schema";
import { Check, Copy, ExternalLink, FileCode2 } from "lucide-react";
import { useEffect, useState } from "react";
import { highlightPayload } from "@/lib/highlight";

export function CodeBlock({ payload }: { payload: CodePayload }) {
  const [html, setHtml] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setHtml(null);
    highlightPayload(payload)
      .then((h) => !cancelled && setHtml(h))
      .catch(() => !cancelled && setHtml(""));
    return () => {
      cancelled = true;
    };
  }, [payload]);

  const copy = async () => {
    await navigator.clipboard.writeText(payload.snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const range = payload.lineNumbers
    ? payload.lineNumbers.start === payload.lineNumbers.end
      ? `L${payload.lineNumbers.start}`
      : `L${payload.lineNumbers.start}–${payload.lineNumbers.end}`
    : null;

  return (
    <figure className="code-block overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-900/60">
      <figcaption className="flex items-center gap-2 border-b border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
        <FileCode2 className="size-3.5 shrink-0 text-zinc-400" aria-hidden />
        <span className="min-w-0 truncate font-mono text-[11.5px] text-zinc-700 dark:text-zinc-300">
          {payload.file ?? "snippet"}
        </span>
        {range && <span className="shrink-0 font-mono text-[11px] text-zinc-400">{range}</span>}
        <span className="ml-auto shrink-0 rounded border border-zinc-200 px-1.5 font-mono text-[10px] leading-4 text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          {payload.language}
        </span>
        {payload.sourceUrl && (
          <a
            href={payload.sourceUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="grid size-6 shrink-0 place-items-center rounded-md text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            title="Open source"
          >
            <ExternalLink className="size-3.5" />
          </a>
        )}
        <button
          type="button"
          onClick={() => void copy()}
          className="grid size-6 shrink-0 place-items-center rounded-md text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          title={copied ? "Copied" : "Copy code"}
          aria-label="Copy code"
        >
          {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
        </button>
      </figcaption>
      {html === null ? (
        <div className="space-y-2 p-4" aria-busy>
          {payload.snippet.split("\n").slice(0, 8).map((_, i) => (
            <div key={i} className="h-3 animate-pulse rounded bg-zinc-200/70 dark:bg-zinc-800" style={{ width: `${40 + ((i * 37) % 55)}%` }} />
          ))}
        </div>
      ) : html ? (
        // Shiki output: source text is HTML-escaped by the highlighter.
        <div dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <pre className="overflow-x-auto p-4 font-mono text-[12.5px]">{payload.snippet}</pre>
      )}
    </figure>
  );
}
