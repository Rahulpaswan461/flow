"use client";

import type { DiagramLevel } from "@flow-diagram/schema";
import clsx from "clsx";
import { Brain, Check, CircleHelp, MousePointerClick, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
import { narrationParts, type Quiz, type Score, scoreMessage } from "@/lib/learn";

/* -------------------------------------------------------------------------- */
/*  Narration with the "why" sentence emphasised                               */
/* -------------------------------------------------------------------------- */

export function Narration({ text, className }: { text: string; className?: string }) {
  return (
    <p className={className}>
      {narrationParts(text).map((p, i) => (
        <span key={i}>
          {i > 0 && " "}
          {p.why ? <mark className="why-mark">{p.text}</mark> : p.text}
        </span>
      ))}
    </p>
  );
}

/* -------------------------------------------------------------------------- */
/*  Predict card                                                               */
/* -------------------------------------------------------------------------- */

interface PredictCardProps {
  quiz: Quiz;
  level: DiagramLevel;
  onAnswer: (answer: number | string) => void;
  onContinue: () => void;
  onSkip: () => void;
}

/** "What happens next?" Shown in place of the next step until the learner commits to a guess. */
export function PredictCard({ quiz, level, onAnswer, onContinue, onSkip }: PredictCardProps) {
  const step = level.steps[quiz.target];
  if (!step) return null;
  const answered = quiz.answer !== undefined;
  const checkpoint = step.checkpoint;
  const correctNodes = step.activeNodeIds.map((id) => level.nodes.find((n) => n.id === id)?.label ?? id);

  return (
    <section
      className={clsx(
        "predict-in space-y-3 rounded-2xl border p-4",
        !answered && "border-violet-300 bg-violet-50/70 dark:border-violet-500/40 dark:bg-violet-500/10",
        answered && quiz.correct && "border-emerald-300 bg-emerald-50/70 dark:border-emerald-500/40 dark:bg-emerald-500/10",
        answered && !quiz.correct && "border-amber-300 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-500/10",
      )}
      aria-live="polite"
    >
      <div className="flex items-center gap-2 text-[12px] font-semibold text-violet-700 dark:text-violet-300">
        <Brain className="size-4" />
        Predict step {step.stepNumber}
      </div>

      {quiz.mode === "choice" && checkpoint ? (
        <>
          <p className="text-[15px] leading-snug font-medium text-zinc-900 dark:text-zinc-100">{checkpoint.question}</p>
          <ol className="space-y-1.5">
            {checkpoint.options.map((opt, i) => {
              const picked = quiz.answer === i;
              const right = i === checkpoint.answerIndex;
              return (
                <li key={i}>
                  <button
                    type="button"
                    disabled={answered}
                    onClick={() => onAnswer(i)}
                    className={clsx(
                      "flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left text-[13.5px] transition",
                      !answered && "border-zinc-200 bg-white hover:border-violet-400 hover:bg-violet-50 active:scale-[0.99] dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-violet-400/60",
                      answered && right && "border-emerald-400 bg-emerald-100/70 text-emerald-900 dark:border-emerald-400/60 dark:bg-emerald-500/15 dark:text-emerald-100",
                      answered && picked && !right && "border-amber-400 bg-amber-100/70 text-amber-900 line-through decoration-amber-500/50 dark:bg-amber-500/15 dark:text-amber-100",
                      answered && !picked && !right && "border-zinc-200 opacity-50 dark:border-zinc-800",
                    )}
                  >
                    <span className="grid size-6 shrink-0 place-items-center rounded-md border border-current/20 font-mono text-[11px]">
                      {answered && right ? <Check className="size-3.5" /> : answered && picked ? <X className="size-3.5" /> : i + 1}
                    </span>
                    {opt}
                  </button>
                </li>
              );
            })}
          </ol>
          {answered && checkpoint.explanation && <p className="text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-300">{checkpoint.explanation}</p>}
        </>
      ) : (
        <>
          <p className="text-[15px] leading-snug font-medium text-zinc-900 dark:text-zinc-100">Which part lights up next?</p>
          {!answered && (
            <p className="flex items-center gap-2 text-[13px] text-zinc-600 dark:text-zinc-400">
              <MousePointerClick className="size-4 shrink-0 text-violet-500" />
              Click the node on the diagram you think does the work in the next step.
            </p>
          )}
          {answered && (
            <p className="text-[13.5px] text-zinc-700 dark:text-zinc-300">
              {quiz.correct ? "Yes! " : "Not quite. "}
              Next up: <strong className="font-semibold">{correctNodes.join(", ")}</strong>.
            </p>
          )}
        </>
      )}

      <div className="flex items-center gap-2 pt-1">
        {answered ? (
          <>
            <span className={clsx("inline-flex items-center gap-1.5 text-[13px] font-semibold", quiz.correct ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300")}>
              {quiz.correct ? <Sparkles className="size-4" /> : <CircleHelp className="size-4" />}
              {quiz.correct ? "Nailed it" : "Good guess, now watch why"}
            </span>
            <button
              type="button"
              onClick={onContinue}
              autoFocus
              className="ml-auto inline-flex min-h-10 items-center rounded-xl bg-zinc-900 px-4 text-[13px] font-medium text-white transition hover:bg-zinc-700 active:scale-[0.98] dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Show step {step.stepNumber} →
            </button>
          </>
        ) : (
          <button type="button" onClick={onSkip} className="ml-auto min-h-10 rounded-lg px-3 text-[12.5px] text-zinc-500 hover:bg-white/60 hover:text-zinc-800 dark:hover:bg-zinc-900 dark:hover:text-zinc-200">
            Skip, just show me
          </button>
        )}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  End of walkthrough                                                         */
/* -------------------------------------------------------------------------- */

interface FinishCardProps {
  level: DiagramLevel;
  score: Score;
  predict: boolean;
  onReplay: () => void;
  onPredict: () => void;
  onJump: (index: number) => void;
  onDrillDown: (id: string) => void;
}

export function FinishCard({ level, score, predict, onReplay, onPredict, onJump, onDrillDown }: FinishCardProps) {
  const deeper = level.nodes.filter((n) => n.subDiagram);
  return (
    <section className="predict-in space-y-4 rounded-2xl border border-indigo-200 bg-gradient-to-b from-indigo-50 to-white p-4 dark:border-indigo-500/30 dark:from-indigo-500/10 dark:to-transparent">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center bg-brand rounded-xl text-white shadow-sm">
          <Trophy className="size-5" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold">Walkthrough complete</h2>
          {score.total > 0 && (
            <p className="text-[13px] text-zinc-600 dark:text-zinc-400">
              You predicted <strong className="text-zinc-900 tabular-nums dark:text-zinc-100">{score.right} of {score.total}</strong> steps
            </p>
          )}
        </div>
      </div>
      <p className="text-[13.5px] leading-relaxed text-zinc-700 dark:text-zinc-300">{scoreMessage(score)}</p>

      <div className="space-y-1.5">
        <h3 className="text-[11.5px] font-semibold text-zinc-500">Recap</h3>
        <ol className="space-y-0.5">
          {level.steps.map((s, i) => (
            <li key={s.stepNumber}>
              <button type="button" onClick={() => onJump(i)} className="flex w-full items-baseline gap-2 rounded-md px-1.5 py-1 text-left text-[13px] hover:bg-white dark:hover:bg-zinc-900">
                <span className="font-mono text-[11px] text-indigo-500 tabular-nums">{s.stepNumber}</span>
                <span className="truncate">{s.title ?? s.narration}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onReplay} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-[13px] font-medium transition hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900">
          <RotateCcw className="size-3.5" /> Replay
        </button>
        {!predict && (
          <button type="button" onClick={onPredict} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-violet-600 px-3 text-[13px] font-medium text-white transition hover:bg-violet-500">
            <Brain className="size-3.5" /> Replay in Predict mode
          </button>
        )}
        {deeper.slice(0, 2).map((n) => (
          <button key={n.id} type="button" onClick={() => onDrillDown(n.id)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-[13px] font-medium text-indigo-800 transition hover:border-indigo-300 dark:border-indigo-500/40 dark:bg-indigo-500/10 dark:text-indigo-200">
            Go deeper: {n.label}
          </button>
        ))}
      </div>
    </section>
  );
}
