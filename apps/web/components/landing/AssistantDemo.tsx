"use client";

import clsx from "clsx";
import { Check, Copy, RotateCcw, Wrench } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { useInView, useReducedMotion } from "./motion";

const ASK = "Walk me through how login works in this repo, visually.";
const REPLY =
  "Here's the login flow as 10 stops: browser, API, database, token signer, and how the refresh token keeps you signed in. Press play and go stop by stop.";

/** An AI-assistant chat that plays once when scrolled into view: ask, Flow runs, a walkthrough link comes back. */
export function AssistantDemo({ onOpen }: { onOpen: () => void }) {
  const reduced = useReducedMotion();
  const [ref, seen] = useInView<HTMLDivElement>(0.45);
  const [stage, setStage] = useState(0);
  const [typed, setTyped] = useState(0);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (reduced) {
      setTyped(ASK.length);
      setStage(5);
    }
  }, [reduced]);

  useEffect(() => {
    if (!seen || reduced) return;
    let t: ReturnType<typeof setTimeout>;
    if (stage === 0) t = setTimeout(() => setStage(1), 300);
    else if (stage === 1) {
      if (typed < ASK.length) t = setTimeout(() => setTyped((n) => n + 2), 30);
      else t = setTimeout(() => setStage(2), 500);
    } else if (stage === 2) t = setTimeout(() => setStage(3), 900);
    else if (stage === 3) t = setTimeout(() => setStage(4), 1500);
    else if (stage === 4) t = setTimeout(() => setStage(5), 900);
    return () => clearTimeout(t);
  }, [seen, reduced, stage, typed, run]);

  const replay = () => {
    setTyped(0);
    setStage(0);
    setRun((r) => r + 1);
  };

  return (
    <div
      ref={ref}
      className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgb(16_24_40_/_0.04),0_24px_48px_-16px_rgb(16_24_40_/_0.18)] dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex items-center gap-2 border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
        <span className="size-2.5 rounded-full bg-teal-500" aria-hidden />
        <span className="text-[13.5px] font-semibold">Your AI assistant</span>
        <span className="text-[13px] text-zinc-500">
          Claude, Cursor, Codex or Antigravity
        </span>
        {stage === 5 && !reduced && (
          <button
            type="button"
            onClick={replay}
            className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <RotateCcw className="size-3.5" /> Replay
          </button>
        )}
      </div>
      <div className="flex min-h-[380px] flex-col gap-3 bg-paper p-4 dark:bg-zinc-950/60">
        {stage >= 1 && (
          <div className="bubble-in ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-zinc-900 px-4 py-2.5 text-[15px] leading-snug text-white dark:bg-zinc-100 dark:text-zinc-900">
            {ASK.slice(0, typed)}
            {stage === 1 && (
              <span className="caret ml-px inline-block h-[1em] w-[2px] translate-y-[2px] bg-current" />
            )}
          </div>
        )}
        {stage === 2 && (
          <div
            className="bubble-in flex gap-1.5 px-2 py-2"
            aria-label="Assistant is thinking"
          >
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="typing-dot size-2 rounded-full bg-zinc-500"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>
        )}
        {stage >= 3 && (
          <div className="bubble-in inline-flex w-fit items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-[13px] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
            <Wrench className="size-3.5" aria-hidden />
            {stage === 3
              ? "Using Flow: reading 9 files…"
              : "Used Flow: built a walkthrough"}
            {stage > 3 && (
              <Check
                className="size-3.5 text-teal-600 dark:text-teal-400"
                aria-hidden
              />
            )}
          </div>
        )}
        {stage >= 4 && (
          <p className="bubble-in max-w-[92%] text-[15px] leading-[1.55] text-zinc-800 dark:text-zinc-200">
            {REPLY}
          </p>
        )}
        {stage >= 5 && (
          <button
            type="button"
            onClick={onOpen}
            className="bubble-in group flex max-w-[92%] items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3 text-left transition hover:-translate-y-0.5 hover:shadow-[0_1px_2px_rgb(16_24_40_/_0.04),0_24px_48px_-16px_rgb(16_24_40_/_0.18)] dark:border-zinc-500 dark:bg-zinc-900"
          >
            <Logo className="size-10 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">
                How JWT login and refresh tokens work
              </span>
              <span className="block text-[13px] text-zinc-500">
                Interactive walkthrough, 10 stops. Opens in Flow.
              </span>
            </span>
            <span className="btn-brand rounded-lg px-3 py-1.5 text-[13px] font-semibold text-white">
              Open
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

export function InstallCommand() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-3 rounded-xl bg-midnight py-2.5 pr-2.5 pl-4 font-mono text-[15px] text-white ring-1 ring-white/5 dark:bg-zinc-900">
      <span className="text-indigo-300" aria-hidden>
        $
      </span>
      <code className="min-w-0 flex-1 truncate">npx explainer-mcp init</code>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText("npx explainer-mcp init");
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className={clsx(
          "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-sans text-[14px] font-semibold transition",
          copied
            ? "bg-teal-400 text-midnight"
            : "bg-white/10 text-white hover:bg-white/20",
        )}
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
