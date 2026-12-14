"use client";

import {
  type Diagram,
  detectInputKind,
  INPUT_KIND_LABEL,
  type InputKind,
} from "@flow-diagram/schema";
import clsx from "clsx";
import {
  Code2,
  FileJson,
  GitBranch,
  KeyRound,
  Lightbulb,
  Loader2,
  Square,
  XCircle,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  type Audience,
  type ExplainEvent,
  LIMITS,
  type Source,
} from "@/lib/explain/types";
import { ApiKeyDialog, readKey } from "./ApiKeyDialog";
import { JsonEditor } from "./JsonEditor";

export type Tab = Source | "json";

const TABS: { id: Tab; label: string; icon: typeof Code2; hint: string }[] = [
  {
    id: "code",
    label: "Code",
    icon: Code2,
    hint: "Paste a function, file or snippet",
  },
  {
    id: "github",
    label: "GitHub repo",
    icon: GitBranch,
    hint: "Link a public repo, folder or file",
  },
  {
    id: "topic",
    label: "Topic",
    icon: Lightbulb,
    hint: "Any idea, technical or not",
  },
  {
    id: "json",
    label: "Diagram JSON",
    icon: FileJson,
    hint: "Already have a diagram? Open it",
  },
];

const SAMPLE_CODE = `function debounce(fn, wait) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn.apply(this, args);
    }, wait);
  };
}

const search = debounce((q) => fetch("/api/search?q=" + q), 300);
input.addEventListener("input", (e) => search(e.target.value));`;

const SAMPLE_ALGO = `def max_area(height):
    left, right = 0, len(height) - 1
    best = 0
    while left < right:
        width = right - left
        best = max(best, width * min(height[left], height[right]))
        if height[left] < height[right]:
            left += 1
        else:
            right -= 1
    return best`;

const KIND_PLAN: Record<InputKind, string> = {
  algorithm:
    "Traced with a small sample input, with live arrays, pointers and Predict questions.",
  code: "Broken into its main phases, with highlighted lines and live state.",
  architecture: "Components and requests, with drill-downs into the key parts.",
  concept:
    "Mental models in plain language, with an analogy and a step-by-step story.",
};

function KindBadge({
  text,
  source,
}: {
  text: string;
  source: "code" | "topic";
}) {
  if (text.trim().length < 12) return null;
  const kind = detectInputKind(text, source);
  return (
    <p
      className="mt-2 flex items-start gap-2 text-[12px] text-zinc-500 dark:text-zinc-400"
      aria-live="polite"
    >
      <span className="shrink-0 rounded-md bg-indigo-500/10 px-1.5 py-px font-medium text-indigo-700 dark:text-indigo-300">
        Looks like: {INPUT_KIND_LABEL[kind]}
      </span>
      <span>{KIND_PLAN[kind]}</span>
    </p>
  );
}

const REPO_EXAMPLES = [
  "https://github.com/sindresorhus/ky",
  "https://github.com/expressjs/express",
  "https://github.com/pmndrs/zustand",
];
const TOPIC_EXAMPLES = [
  "Design a URL shortener that handles 10k requests a second",
  "How binary search finds a number in a sorted array",
  "How HTTPS keeps a connection private",
  "How compound interest grows savings",
  "How a vaccine trains the immune system",
  "How Git merges two branches",
];
const AUDIENCE_LABEL: Record<Audience, string> = {
  beginner: "New to this",
  developer: "Developer",
  expert: "Expert",
};

type Run =
  | { state: "idle" }
  | { state: "running"; log: string[]; chars: number }
  | { state: "error"; message: string; needsKey: boolean };

export function ExplainBox({
  tab,
  onTab,
  json,
  onJson,
  onLaunch,
  launching,
}: {
  tab: Tab;
  onTab: (t: Tab) => void;
  json: string;
  onJson: (v: string) => void;
  onLaunch: (d: Diagram, fixes?: string[]) => void;
  launching: boolean;
}) {
  const [code, setCode] = useState("");
  const [repo, setRepo] = useState("");
  const [topic, setTopic] = useState("");
  const [focus, setFocus] = useState("");
  const [audience, setAudience] = useState<Audience>("developer");
  const [run, setRun] = useState<Run>({ state: "idle" });
  const [key, setKey] = useState("");
  const [serverKey, setServerKey] = useState(false);
  const [freeTrial, setFreeTrial] = useState(false);
  const [keyOpen, setKeyOpen] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const pendingRun = useRef(false);

  useEffect(() => {
    setKey(readKey());
    fetch("/api/explain")
      .then(
        (r) => r.json() as Promise<{ serverKey: boolean; freeTrial?: boolean }>,
      )
      .then((r) => {
        setServerKey(r.serverKey);
        setFreeTrial(Boolean(r.freeTrial));
      })
      .catch(() => {});
  }, []);

  // Run the request the visitor started before they added a key.
  useEffect(() => {
    if (key && pendingRun.current) {
      pendingRun.current = false;
      void generate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const input = tab === "code" ? code : tab === "github" ? repo : topic;
  const tooLong =
    tab === "code"
      ? code.length > LIMITS.code
      : tab === "topic"
        ? topic.length > LIMITS.topic
        : false;
  const repoOk =
    tab !== "github" ||
    /^(https?:\/\/)?(www\.)?github\.com\/[^/\s]+\/[^/\s]+/i.test(repo.trim());
  const canRun =
    tab !== "json" &&
    input.trim().length > 0 &&
    !tooLong &&
    repoOk &&
    run.state !== "running";
  const hasKey = Boolean(key) || serverKey;

  const generate = async () => {
    if (tab === "json" || !canRun) return;
    if (!hasKey) {
      pendingRun.current = true;
      setKeyOpen(true);
      return;
    }
    const ctrl = new AbortController();
    abort.current = ctrl;
    setRun({
      state: "running",
      log: [tab === "github" ? "Starting" : "Sending to the AI"],
      chars: 0,
    });
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          ...(key ? { "x-groq-key": key } : {}),
        },
        body: JSON.stringify({ source: tab, input, focus, audience }),
      });
      if (!res.body) throw new Error("No response");
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (value) buf += value;
        const lines = buf.split("\n");
        buf = done ? "" : (lines.pop() ?? "");
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line) as ExplainEvent;
          if (e.type === "status")
            setRun((r) =>
              r.state === "running" ? { ...r, log: [...r.log, e.text] } : r,
            );
          else if (e.type === "progress")
            setRun((r) =>
              r.state === "running" ? { ...r, chars: e.chars } : r,
            );
          else if (e.type === "error") {
            setRun({
              state: "error",
              message: e.message,
              needsKey: [
                "NO_KEY",
                "BAD_KEY",
                "TRIAL_LIMIT",
                "TRIAL_BUSY",
              ].includes(e.code),
            });
            return;
          } else if (e.type === "done") {
            setRun({ state: "idle" });
            onLaunch(e.diagram, e.fixes);
            return;
          }
        }
        if (done) break;
      }
      setRun({
        state: "error",
        message:
          "The connection closed before the diagram was ready. Try again.",
        needsKey: false,
      });
    } catch (err) {
      if ((err as Error).name === "AbortError") setRun({ state: "idle" });
      else
        setRun({
          state: "error",
          message: "Couldn't reach the server. Is it running?",
          needsKey: false,
        });
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900">
      {/* Tabs */}
      <div
        role="tablist"
        aria-label="What do you want to explain?"
        className="flex gap-5 overflow-x-auto border-b border-zinc-200 px-4 sm:px-5 dark:border-zinc-800"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const on = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={on}
              type="button"
              onClick={() => onTab(t.id)}
              className={clsx(
                "-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-4 pt-3.5 pb-2.5 text-[14px] font-semibold transition-colors",
                on
                  ? "border-indigo-600 text-zinc-900 dark:border-indigo-400 dark:text-zinc-100"
                  : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100",
              )}
            >
              <Icon className="size-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      <div className="p-4 sm:p-5">
        {tab === "json" ? (
          <JsonEditor
            value={json}
            onChange={onJson}
            onLaunch={(d) => onLaunch(d)}
            launching={launching}
          />
        ) : (
          <>
            {tab === "code" && (
              <Field
                label="Your code"
                hint={`${code.length.toLocaleString()} / ${LIMITS.code.toLocaleString()}`}
                error={
                  tooLong
                    ? "Too long. Paste the part you want explained."
                    : undefined
                }
              >
                <textarea
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={(e) =>
                    (e.metaKey || e.ctrlKey) &&
                    e.key === "Enter" &&
                    void generate()
                  }
                  spellCheck={false}
                  aria-label="Code to explain"
                  placeholder="Paste a function, a component, a SQL query, a config file…"
                  className={inputCls(
                    "min-h-[200px] resize-y font-mono text-[12.5px] leading-relaxed",
                  )}
                />
                <Chips>
                  <Chip onClick={() => setCode(SAMPLE_CODE)}>
                    Try a sample: debounce()
                  </Chip>
                  <Chip onClick={() => setCode(SAMPLE_ALGO)}>
                    Try an algorithm: two pointers
                  </Chip>
                </Chips>
                <KindBadge text={code} source="code" />
              </Field>
            )}
            {tab === "github" && (
              <Field
                label="GitHub URL"
                hint="Public repos. Link a folder or file to zoom in."
                error={
                  repo && !repoOk
                    ? "Use a link like https://github.com/owner/repo"
                    : undefined
                }
              >
                <input
                  value={repo}
                  onChange={(e) => setRepo(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void generate()}
                  type="url"
                  aria-label="GitHub URL"
                  placeholder="https://github.com/owner/repo"
                  className={inputCls("font-mono text-[13px]")}
                />
                <Chips>
                  {REPO_EXAMPLES.map((r) => (
                    <Chip key={r} onClick={() => setRepo(r)}>
                      {r.replace("https://github.com/", "")}
                    </Chip>
                  ))}
                </Chips>
              </Field>
            )}
            {tab === "topic" && (
              <Field
                label="What do you want to understand?"
                error={tooLong ? "Keep it under 2,000 characters." : undefined}
              >
                <textarea
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void generate();
                    }
                  }}
                  rows={2}
                  aria-label="Topic"
                  placeholder="e.g. How does a database index make queries fast?"
                  className={inputCls("resize-none text-[14px]")}
                />
                <Chips>
                  {TOPIC_EXAMPLES.map((t) => (
                    <Chip key={t} onClick={() => setTopic(t)}>
                      {t}
                    </Chip>
                  ))}
                </Chips>
                <KindBadge text={topic} source="topic" />
              </Field>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
              <Field label="Focus (optional)">
                <input
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                  maxLength={LIMITS.focus}
                  placeholder={
                    tab === "github"
                      ? "e.g. How does a request reach the router?"
                      : tab === "topic"
                        ? "e.g. Use a real-world analogy"
                        : "e.g. Why is the timer reset on every call?"
                  }
                  className={inputCls("text-[13px]")}
                />
              </Field>
              <Field label="Explain for">
                <div
                  role="radiogroup"
                  className="flex rounded-lg border border-zinc-200 p-0.5 dark:border-zinc-700"
                >
                  {(Object.keys(AUDIENCE_LABEL) as Audience[]).map((a) => (
                    <button
                      key={a}
                      type="button"
                      role="radio"
                      aria-checked={audience === a}
                      onClick={() => setAudience(a)}
                      className={clsx(
                        "rounded-md px-2.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition",
                        audience === a
                          ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                          : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100",
                      )}
                    >
                      {AUDIENCE_LABEL[a]}
                    </button>
                  ))}
                </div>
              </Field>
            </div>

            {run.state === "running" && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 dark:border-indigo-500/30 dark:bg-indigo-500/10"
              >
                <div className="flex items-center gap-2 text-[13px] font-medium text-indigo-800 dark:text-indigo-200">
                  <Loader2 className="size-4 animate-spin" />
                  {run.log.at(-1)}
                  {run.chars > 0 && (
                    <span className="font-normal opacity-70">
                      , drawing ({Math.round(run.chars / 100) / 10}k characters)
                    </span>
                  )}
                </div>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-500/20">
                  <div className="h-full w-1/3 animate-[indeterminate_1.4s_ease-in-out_infinite] rounded-full bg-indigo-500" />
                </div>
                <p className="mt-2 text-[12px] text-indigo-700/80 dark:text-indigo-300/80">
                  Usually 30 to 90 seconds. The AI is picking the parts,
                  ordering the steps and writing the narration.
                </p>
              </div>
            )}
            {run.state === "error" && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-[13px] text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
              >
                <XCircle className="mt-0.5 size-4 shrink-0" />
                <span className="flex-1">{run.message}</span>
                {run.needsKey && (
                  <button
                    type="button"
                    onClick={() => setKeyOpen(true)}
                    className="font-medium underline underline-offset-2"
                  >
                    {run.message.includes("free")
                      ? "Add your key"
                      : "Update key"}
                  </button>
                )}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setKeyOpen(true)}
                className="inline-flex items-center gap-1.5 text-[12px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                <KeyRound className="size-3.5" />
                {key
                  ? "Using your own API key. Change it"
                  : freeTrial
                    ? "Free trial, no key needed. Use your own provider key"
                    : serverKey
                      ? "Running on this site's key. Use your own"
                      : "Add your API key to start"}
              </button>
              {run.state === "running" ? (
                <button
                  type="button"
                  onClick={() => abort.current?.abort()}
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 px-4 py-2 text-[13px] font-medium transition hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  <Square className="size-3.5" /> Stop
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canRun}
                  onClick={() => void generate()}
                  className="inline-flex items-center gap-2 btn-brand rounded-lg px-5 py-2.5 text-[14px] font-semibold active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Explain it
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <ApiKeyDialog
        open={keyOpen}
        onClose={() => setKeyOpen(false)}
        onSaved={(k) => {
          setKey(k);
          if (!k) pendingRun.current = false;
          if (run.state === "error" && run.needsKey) setRun({ state: "idle" });
        }}
      />
    </div>
  );
}

function inputCls(extra: string) {
  return clsx(
    "w-full rounded-lg border border-zinc-300 bg-zinc-50/60 px-3 py-2.5 text-zinc-800 outline-none transition placeholder:text-zinc-400 focus:border-indigo-600 focus:bg-white focus:ring-2 focus:ring-indigo-600/20 dark:border-zinc-700 dark:bg-zinc-950/50 dark:text-zinc-200 dark:placeholder:text-zinc-600 dark:focus:bg-zinc-950",
    extra,
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold text-zinc-700 dark:text-zinc-300">
          {label}
        </span>
        {error ? (
          <span className="text-[11.5px] text-red-600 dark:text-red-400">
            {error}
          </span>
        ) : hint ? (
          <span className="text-[11.5px] text-zinc-400">{hint}</span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function Chips({ children }: { children: ReactNode }) {
  return <div className="mt-2 flex flex-wrap gap-1.5">{children}</div>;
}

function Chip({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-zinc-300 px-3 py-1 text-[13px] text-zinc-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300"
    >
      {children}
    </button>
  );
}
