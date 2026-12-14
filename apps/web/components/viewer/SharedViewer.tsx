"use client";

import type { Diagram } from "@flow-diagram/schema";
import { AlertTriangle, Link2Off, Loader2, Workflow } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { decodeShareHash } from "@/lib/share";
import { Viewer } from "./Viewer";

type State =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "error"; message: string }
  | { status: "ready"; diagram: Diagram };

/**
 * The fragment is only readable in the browser, so this page renders a
 * loading state first, then decodes and validates the link.
 */
export function SharedViewer() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    const read = () => {
      const result = decodeShareHash(window.location.hash);
      if (!result) setState({ status: "empty" });
      else if (!result.ok) setState({ status: "error", message: result.error });
      else setState({ status: "ready", diagram: result.state.diagram });
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  if (state.status === "ready") return <Viewer initialDiagram={state.diagram} />;

  return (
    <div className="grid h-dvh place-items-center bg-zinc-50 px-6 dark:bg-zinc-950">
      <div className="w-full max-w-sm text-center">
        <span className="mx-auto mb-4 grid size-10 place-items-center rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-zinc-900">
          <Workflow className="size-5" />
        </span>
        {state.status === "loading" && (
          <p className="inline-flex items-center gap-2 text-sm text-zinc-500">
            <Loader2 className="size-4 animate-spin" /> Opening diagram…
          </p>
        )}
        {state.status === "empty" && (
          <>
            <Link2Off className="mx-auto mb-2 size-5 text-zinc-400" />
            <h1 className="text-[15px] font-semibold">This link has no diagram</h1>
            <p className="mt-1 text-[13px] text-zinc-500">Links from the MCP server end in <code>#data=…</code>.</p>
          </>
        )}
        {state.status === "error" && (
          <>
            <AlertTriangle className="mx-auto mb-2 size-5 text-amber-500" />
            <h1 className="text-[15px] font-semibold">Couldn’t open this diagram</h1>
            <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">{state.message}</p>
          </>
        )}
        {state.status !== "loading" && (
          <Link
            href="/"
            className="mt-5 inline-flex rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[13px] font-medium transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800"
          >
            Paste JSON or pick a template
          </Link>
        )}
      </div>
    </div>
  );
}
