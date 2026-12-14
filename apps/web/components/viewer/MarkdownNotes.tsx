"use client";

import type { MarkdownPayload } from "@flow-diagram/schema";
import katex from "katex";
import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

/** Raw HTML in notes is not rendered (react-markdown escapes it), so shared diagrams can't inject markup. */
export function MarkdownNotes({ payload }: { payload: MarkdownPayload }) {
  return (
    <div className="space-y-4">
      <div className="md">
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[rehypeKatex]}
          components={{
            a: ({ href, children }) => (
              <a href={href} target="_blank" rel="noopener noreferrer nofollow">
                {children}
              </a>
            ),
          }}
        >
          {payload.notes}
        </ReactMarkdown>
      </div>
      {payload.formulas?.map((f, i) => <Formula key={i} tex={f.tex} label={f.label} />)}
    </div>
  );
}

function Formula({ tex, label }: { tex: string; label?: string | undefined }) {
  const html = useMemo(
    () => katex.renderToString(tex, { displayMode: true, throwOnError: false, trust: false, strict: "ignore" }),
    [tex],
  );
  return (
    <figure className="rounded-xl border border-zinc-200 bg-zinc-50/60 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="overflow-x-auto text-zinc-900 dark:text-zinc-100" dangerouslySetInnerHTML={{ __html: html }} />
      {label && <figcaption className="mt-1 text-center text-[11px] text-zinc-500">{label}</figcaption>}
    </figure>
  );
}
