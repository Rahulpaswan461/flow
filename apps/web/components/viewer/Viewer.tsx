"use client";

import { type Diagram, repairDiagram, sanitizeLevelRefs } from "@flow-diagram/schema";
import { ReactFlowProvider } from "@xyflow/react";
import { AlertTriangle, Brain, ChevronDown, FlaskConical, FolderOpen, Keyboard, MousePointerClick, Share2, Wrench, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolvePath, stepDurationMs } from "@/lib/diagram";
import { gradeQuiz, type Quiz, quizFor, type Score } from "@/lib/learn";
import { decodeShareHash } from "@/lib/share";
import { Breadcrumbs } from "./Breadcrumbs";
import { ErrorBoundary } from "./ErrorBoundary";
import { FlowCanvas } from "./FlowCanvas";
import { Inspector } from "./Inspector";
import { Logo } from "@/components/Logo";
import { PlaybackBar } from "./PlaybackBar";
import { ShareDialog } from "./ShareDialog";
import { ShortcutSheet } from "./ShortcutSheet";
import { ThemeToggle, useTheme } from "./ThemeToggle";

export function Viewer({ initialDiagram }: { initialDiagram: Diagram }) {
  const [diagram, setDiagram] = useState<Diagram>(initialDiagram);
  const [path, setPath] = useState<string[]>([]);
  const [stepIndex, setStepIndex] = useState(-1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [fitRequest, setFitRequest] = useState(0);
  const [theme, setTheme] = useTheme();
  const fileInput = useRef<HTMLInputElement>(null);

  // Predict mode: before each next step the learner guesses what happens.
  const [predict, setPredict] = useState(false);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [score, setScore] = useState<Score>({ right: 0, total: 0 });
  const answered = useRef(new Set<string>());
  const [finished, setFinished] = useState(false);

  const crumbs = useMemo(() => resolvePath(diagram, path), [diagram, path]);
  // Belt and braces: even a diagram that skipped validation can't hand the
  // canvas an edge or step that points at a node that isn't there.
  const level = useMemo(() => sanitizeLevelRefs(crumbs[crumbs.length - 1]!.level), [crumbs]);
  const levelKey = crumbs.map((c) => c.nodeId ?? "root").join("/");
  const steps = level.steps;
  const step = steps[stepIndex] ?? null;

  /* ---------- loading ---------- */

  const load = useCallback((next: Diagram, nextPath: string[] = [], nextStep = -1) => {
    const valid = resolvePath(next, nextPath).slice(1).map((c) => c.nodeId!);
    const lvl = resolvePath(next, valid).at(-1)!.level;
    setDiagram(next);
    setPath(valid);
    setStepIndex(nextStep >= 0 && nextStep < lvl.steps.length ? nextStep : -1);
    setSelectedId(null);
    setPlaying(false);
    setQuiz(null);
    setFinished(false);
    setScore({ right: 0, total: 0 });
    answered.current.clear();
  }, []);

  // Shared links: `/v#data=<lz-string>`. Read on mount and when the hash changes.
  useEffect(() => {
    const read = () => {
      const result = decodeShareHash(window.location.hash);
      if (!result) return;
      if (result.ok) {
        load(result.state.diagram, result.state.path, result.state.step);
        setNotice(fixNotice(result.fixes));
      } else setNotice({ tone: "warn", text: result.error });
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [load]);

  const openFile = async (file: File) => {
    try {
      const result = repairDiagram(JSON.parse(await file.text()));
      if (!result.success) {
        setNotice({
          tone: "warn",
          text: `“${file.name}” isn’t a valid diagram (${result.issues.length} problem${result.issues.length > 1 ? "s" : ""}).`,
          details: result.issues.map((i) => `${i.path}: ${i.message}`),
        });
        return;
      }
      history.replaceState(null, "", window.location.pathname);
      load(result.data);
      setNotice(fixNotice(result.fixes));
    } catch {
      setNotice({ tone: "warn", text: `“${file.name}” isn’t valid JSON.` });
    }
  };

  /* ---------- navigation ---------- */

  const goToStep = useCallback(
    (i: number) => {
      const next = Math.max(-1, Math.min(i, steps.length - 1));
      setStepIndex(next);
      setSelectedId(null); // let the inspector follow the step
      setQuiz(null);
      if (next === steps.length - 1 && next >= 0) setFinished(true);
    },
    [steps.length],
  );

  /**
   * Every "go to step i" goes through here. In Predict mode, moving forward by
   * one step first asks the learner to guess it (once per step).
   */
  const requestStep = useCallback(
    (i: number) => {
      const key = `${levelKey}:${i}`;
      if (predict && i === stepIndex + 1 && i < steps.length && !answered.current.has(key)) {
        const q = quizFor(steps, i);
        if (q) {
          setPlaying(false);
          setSelectedId(null);
          setQuiz(q);
          return;
        }
      }
      goToStep(i);
    },
    [predict, stepIndex, steps, levelKey, goToStep],
  );

  const answerQuiz = useCallback(
    (answer: number | string) => {
      if (!quiz || quiz.answer !== undefined) return;
      const graded = gradeQuiz(quiz, steps, answer);
      answered.current.add(`${levelKey}:${quiz.target}`);
      setQuiz(graded);
      setScore((s) => ({ right: s.right + (graded.correct ? 1 : 0), total: s.total + 1 }));
    },
    [quiz, steps, levelKey],
  );

  const continueQuiz = useCallback(() => {
    if (!quiz) return;
    answered.current.add(`${levelKey}:${quiz.target}`);
    goToStep(quiz.target);
  }, [quiz, levelKey, goToStep]);

  const startPredict = useCallback(() => {
    if (steps.length === 0) return;
    answered.current.clear();
    setScore({ right: 0, total: 0 });
    setFinished(false);
    setPlaying(false);
    setSelectedId(null);
    setPredict(true);
    setStepIndex(-1);
    const q = quizFor(steps, 0);
    if (q) setQuiz(q);
    else goToStep(0);
  }, [steps, goToStep]);

  const stopPredict = useCallback(() => {
    setPredict(false);
    setQuiz(null);
  }, []);

  const replay = useCallback(() => {
    if (predict) return startPredict();
    setFinished(false);
    goToStep(0);
    setPlaying(true);
  }, [predict, startPredict, goToStep]);

  const drillDown = useCallback(
    (nodeId: string) => {
      if (!level.nodes.find((n) => n.id === nodeId)?.subDiagram) return;
      setPath((p) => [...p, nodeId]);
      setStepIndex(-1);
      setSelectedId(null);
      setPlaying(false);
      setQuiz(null);
      setFinished(false);
    },
    [level],
  );

  const navigateTo = useCallback(
    (depth: number) => {
      // Coming back up, select the node we drilled into so the user keeps their place.
      setSelectedId(path[depth] ?? null);
      setPath((p) => p.slice(0, depth));
      setStepIndex(-1);
      setPlaying(false);
      setQuiz(null);
      setFinished(false);
    },
    [path],
  );

  const togglePlay = useCallback(() => {
    if (steps.length === 0) return;
    if (playing) return setPlaying(false);
    if (quiz) return; // answer first
    if (stepIndex >= steps.length - 1) {
      setFinished(false);
      goToStep(0);
    } else if (stepIndex < 0) {
      requestStep(0);
      if (predict && !answered.current.has(`${levelKey}:0`)) return;
    }
    setPlaying(true);
  }, [playing, stepIndex, steps.length, goToStep, requestStep, quiz, predict, levelKey]);

  // Autoplay: linger on each step for its reading time, stop at the end.
  useEffect(() => {
    if (!playing || !step) return;
    const t = setTimeout(() => {
      if (stepIndex >= steps.length - 1) setPlaying(false);
      else requestStep(stepIndex + 1);
    }, stepDurationMs(step));
    return () => clearTimeout(t);
  }, [playing, step, stepIndex, steps.length, requestStep]);

  // Keyboard: ← → step, Space play/pause, Esc backs out one layer, F fits, ? shows help.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shareOpen || shortcutsOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable=true], dialog")) return;
      if (quiz) {
        // While predicting: 1-4 answer, Enter / → continue once answered, Esc or ← cancel.
        const n = Number.parseInt(e.key, 10);
        if (quiz.mode === "choice" && quiz.answer === undefined && n >= 1 && n <= 4) {
          e.preventDefault();
          answerQuiz(n - 1);
        } else if ((e.key === "Enter" || e.key === "ArrowRight") && quiz.answer !== undefined) {
          e.preventDefault();
          continueQuiz();
        } else if (e.key === "Escape" || e.key === "ArrowLeft") {
          e.preventDefault();
          setQuiz(null);
        }
        return;
      }
      switch (e.key) {
        case "ArrowRight":
          e.preventDefault();
          setPlaying(false);
          requestStep(stepIndex + 1);
          break;
        case "ArrowLeft":
          e.preventDefault();
          setPlaying(false);
          goToStep(stepIndex - 1);
          break;
        case "p":
        case "P":
          e.preventDefault();
          if (predict) stopPredict();
          else startPredict();
          break;
        case " ":
          // A focused button already toggles itself on Space.
          if (target?.closest("button")) return;
          e.preventDefault();
          togglePlay();
          break;
        case "Escape":
          // Peel back one layer: open node → sub-diagram → walkthrough.
          if (selectedId) setSelectedId(null);
          else if (path.length > 0) navigateTo(path.length - 1);
          else if (stepIndex >= 0) {
            setPlaying(false);
            goToStep(-1);
          }
          break;
        case "f":
        case "F":
          e.preventDefault();
          setFitRequest((n) => n + 1);
          break;
        case "?":
          setShortcutsOpen(true);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shareOpen, shortcutsOpen, stepIndex, selectedId, path.length, goToStep, requestStep, togglePlay, navigateTo, quiz, answerQuiz, continueQuiz, predict, startPredict, stopPredict]);

  const picking = quiz?.mode === "node" && quiz.answer === undefined;
  const select = useCallback(
    (id: string | null) => {
      if (picking) {
        if (id) answerQuiz(id);
        return;
      }
      setSelectedId(id);
    },
    [picking, answerQuiz],
  );
  const reveal = useMemo(
    () =>
      quiz?.mode === "node" && quiz.answer !== undefined
        ? { right: steps[quiz.target]?.activeNodeIds ?? [], picked: typeof quiz.answer === "string" ? quiz.answer : undefined }
        : null,
    [quiz, steps],
  );

  /* ---------- render ---------- */

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-zinc-200 px-3 sm:px-4 dark:border-zinc-800">
        <Link href="/" className="flex shrink-0 items-center gap-2 rounded-lg pr-1" title="Home: paste JSON or pick a template">
          <Logo />
          <span className="hidden text-[16px] font-semibold tracking-[-0.02em] sm:inline">Flow</span>
        </Link>
        <span className="h-5 w-px shrink-0 bg-zinc-200 dark:bg-zinc-800" aria-hidden />
        <div className="min-w-0 flex-1">
          <Breadcrumbs crumbs={crumbs} onNavigate={navigateTo} />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void openFile(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 sm:inline-flex dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
          >
            <FolderOpen className="size-3.5" />
            Open JSON
          </button>
          {steps.length > 1 && (
            <button
              type="button"
              onClick={predict ? stopPredict : startPredict}
              aria-pressed={predict}
              title="Predict mode: guess each next step before it plays (P)"
              className={
                predict
                  ? "inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-2.5 py-1.5 text-[12.5px] font-medium text-white shadow-sm transition hover:bg-violet-500"
                  : "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-zinc-600 transition hover:bg-violet-50 hover:text-violet-700 dark:text-zinc-400 dark:hover:bg-violet-500/10 dark:hover:text-violet-300"
              }
            >
              <Brain className="size-3.5" />
              <span className="hidden sm:inline">Predict</span>
              {predict && score.total > 0 && (
                <span className="rounded bg-white/20 px-1 font-mono text-[11px] tabular-nums">
                  {score.right}/{score.total}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setShareOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-[12.5px] font-medium text-white shadow-sm transition hover:bg-zinc-700 active:scale-[0.98] dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Share2 className="size-3.5" />
            Share
          </button>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            aria-label="Keyboard shortcuts (?)"
            title="Keyboard shortcuts (?)"
            className="hidden size-8 place-items-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 sm:grid dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
          >
            <Keyboard className="size-4" />
          </button>
          <ThemeToggle theme={theme} onChange={setTheme} />
        </div>
      </header>

      {notice && <NoticeBar notice={notice} onDismiss={() => setNotice(null)} />}

      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="relative h-[58vh] shrink-0 lg:h-auto lg:w-[65%] lg:shrink" aria-label="Diagram canvas">
          <ErrorBoundary
            area="canvas"
            resetKey={levelKey}
            onEscape={path.length > 0 ? { label: "Back to top level", action: () => navigateTo(0) } : undefined}
          >
            <ReactFlowProvider>
              <FlowCanvas
                level={level}
                levelKey={levelKey}
                step={step}
                selectedId={selectedId}
                colorMode={theme}
                fitRequest={fitRequest}
                onSelect={select}
                onDrillDown={drillDown}
                picking={picking}
                reveal={reveal}
                overlay={
                  level.meta.sampleInput ? (
                    <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-zinc-200 bg-white/90 px-2.5 py-1 text-[11.5px] shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
                      <FlaskConical className="size-3.5 shrink-0 text-indigo-500" />
                      <span className="text-zinc-500">Input</span>
                      <code className="truncate font-mono text-zinc-800 dark:text-zinc-200">{level.meta.sampleInput}</code>
                    </span>
                  ) : null
                }
              />
            </ReactFlowProvider>
          </ErrorBoundary>
          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex flex-col items-center gap-2">
            {picking && (
              <span className="predict-in inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-[13px] font-medium text-white shadow-lg">
                <MousePointerClick className="size-4" />
                Which part lights up next? Click it.
              </span>
            )}
            <PlaybackBar
              steps={steps}
              index={stepIndex}
              playing={playing}
              predict={predict}
              onIndexChange={(i) => {
                setPlaying(false);
                requestStep(i);
              }}
              onScrub={(i) => {
                setPlaying(false);
                goToStep(i);
              }}
              onTogglePlay={togglePlay}
            />
          </div>
        </section>
        <div className="min-h-0 flex-1 border-t border-zinc-200 lg:w-[35%] lg:flex-none lg:border-t-0 lg:border-l dark:border-zinc-800">
          <ErrorBoundary area="inspector" resetKey={`${levelKey}:${stepIndex}:${selectedId ?? ""}:${quiz?.target ?? ""}`}>
            <Inspector
              level={level}
              stepIndex={stepIndex}
              selectedId={selectedId}
              onSelect={select}
              onDrillDown={drillDown}
              onPlay={togglePlay}
              learning={{
                predict,
                quiz,
                score,
                finished,
                onStartPredict: startPredict,
                onAnswer: answerQuiz,
                onContinue: continueQuiz,
                onSkip: continueQuiz,
                onReplay: replay,
                onJump: (i) => {
                  setPlaying(false);
                  goToStep(i);
                },
              }}
            />
          </ErrorBoundary>
        </div>
      </main>

      <ShareDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        diagram={diagram}
        path={path}
        stepIndex={stepIndex}
      />
      <ShortcutSheet open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}

/* ---------- notices ---------- */

interface Notice {
  tone: "warn" | "info";
  text: string;
  details?: string[];
}

function fixNotice(fixes: string[]): Notice | null {
  if (fixes.length === 0) return null;
  return {
    tone: "info",
    text: `Auto-fixed ${fixes.length} problem${fixes.length > 1 ? "s" : ""} in this diagram so it could render.`,
    details: fixes,
  };
}

function NoticeBar({ notice, onDismiss }: { notice: Notice; onDismiss: () => void }) {
  const warn = notice.tone === "warn";
  const Icon = warn ? AlertTriangle : Wrench;
  return (
    <div
      role={warn ? "alert" : "status"}
      className={
        warn
          ? "border-b border-amber-300/60 bg-amber-50 px-4 py-2 text-[12.5px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
          : "border-b border-sky-200 bg-sky-50 px-4 py-2 text-[12.5px] text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200"
      }
    >
      <div className="flex items-start gap-2">
        <Icon className="mt-0.5 size-3.5 shrink-0" />
        <div className="min-w-0 flex-1">
          {notice.details?.length ? (
            <details>
              <summary className="cursor-pointer list-none">
                {notice.text} <span className="inline-flex items-center gap-0.5 underline underline-offset-2 opacity-80">Details<ChevronDown className="size-3" /></span>
              </summary>
              <ul className="mt-1.5 max-h-40 list-disc space-y-0.5 overflow-auto pl-4 font-mono text-[11.5px] opacity-90">
                {notice.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </details>
          ) : (
            notice.text
          )}
        </div>
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="opacity-60 hover:opacity-100">
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
