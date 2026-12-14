"use client";

import type { DiagramLevel, DiagramNode, DiagramStep } from "@flow-diagram/schema";
import clsx from "clsx";
import { ArrowRight, Brain, FlaskConical, Layers, MousePointerClick, PlayCircle, X } from "lucide-react";
import { changedKeys } from "@/lib/diagram";
import { numericSeries, type Quiz, type Score } from "@/lib/learn";
import { nodeVisual } from "@/lib/visuals";
import { CodeBlock } from "./CodeBlock";
import { InlineText } from "./InlineText";
import { FinishCard, Narration, PredictCard } from "./Learning";
import { MarkdownNotes } from "./MarkdownNotes";
import { StateSnapshot } from "./StateSnapshot";

interface InspectorProps {
  level: DiagramLevel;
  stepIndex: number;
  /** Node chosen by the user; falls back to the step's first active node. */
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onDrillDown: (id: string) => void;
  onPlay: () => void;
  learning: LearningProps;
}

/** Predict mode and end-of-walkthrough state, owned by the Viewer. */
export interface LearningProps {
  predict: boolean;
  quiz: Quiz | null;
  score: Score;
  /** True once the learner has reached the last step on this level. */
  finished: boolean;
  onStartPredict: () => void;
  onAnswer: (answer: number | string) => void;
  onContinue: () => void;
  onSkip: () => void;
  onReplay: () => void;
  onJump: (index: number) => void;
}

export function Inspector({ level, stepIndex, selectedId, onSelect, onDrillDown, onPlay, learning }: InspectorProps) {
  const step = level.steps[stepIndex] ?? null;
  const focusId = selectedId ?? step?.activeNodeIds[0] ?? null;
  const focusNode = focusId ? level.nodes.find((n) => n.id === focusId) ?? null : null;

  return (
    <aside
      className="flex h-full min-h-0 flex-col border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
      aria-label="Inspector"
    >
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pt-5 pb-28 lg:pb-8">
        {learning.quiz && (
          <PredictCard
            key={`quiz-${learning.quiz.target}`}
            quiz={learning.quiz}
            level={level}
            onAnswer={learning.onAnswer}
            onContinue={learning.onContinue}
            onSkip={learning.onSkip}
          />
        )}

        {step ? (
          <StepSection key={`${stepIndex}`} step={step} total={level.steps.length} steps={level.steps} index={stepIndex} level={level} focusId={focusId} onSelect={onSelect} />
        ) : (
          !learning.quiz && <Overview level={level} onSelect={onSelect} onPlay={onPlay} onPredict={learning.onStartPredict} />
        )}

        {learning.finished && !learning.quiz && stepIndex === level.steps.length - 1 && (
          <FinishCard
            level={level}
            score={learning.score}
            predict={learning.predict}
            onReplay={learning.onReplay}
            onPredict={learning.onStartPredict}
            onJump={learning.onJump}
            onDrillDown={onDrillDown}
          />
        )}

        {focusNode && (
          <NodeSection
            key={focusNode.id}
            node={focusNode}
            pinned={selectedId !== null}
            onClear={() => onSelect(null)}
            onDrillDown={onDrillDown}
          />
        )}

        {!focusNode && step === null && (
          <p className="flex items-center gap-2 text-xs text-zinc-400">
            <MousePointerClick className="size-3.5" /> Click any node to inspect it.
          </p>
        )}
      </div>
    </aside>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[10.5px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">{children}</h2>;
}

function Overview({
  level,
  onSelect,
  onPlay,
  onPredict,
}: {
  level: DiagramLevel;
  onSelect: (id: string) => void;
  onPlay: () => void;
  onPredict: () => void;
}) {
  return (
    <section className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          <Tag>{level.meta.diagramType}</Tag>
          <Tag>#{level.meta.domainTag}</Tag>
        </div>
        <h1 className="text-lg leading-snug font-semibold tracking-[-0.015em] text-balance">{level.meta.title}</h1>
        <p className="text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">{level.meta.summary}</p>
        {level.meta.sampleInput && (
          <p className="flex items-start gap-2 rounded-lg bg-zinc-50 px-3 py-2 text-[12.5px] dark:bg-zinc-900">
            <FlaskConical className="mt-0.5 size-3.5 shrink-0 text-indigo-500" />
            <span>
              <span className="text-zinc-500">Traced with </span>
              <code className="font-mono text-zinc-800 dark:text-zinc-200">{level.meta.sampleInput}</code>
            </span>
          </p>
        )}
      </div>
      {level.steps.length > 0 && (
        <button
          type="button"
          onClick={onPlay}
          className="group flex w-full items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3.5 py-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:hover:border-indigo-500/50"
        >
          <PlayCircle className="size-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <span className="flex-1">
            <span className="block text-[13px] font-medium text-indigo-900 dark:text-indigo-200">Play the walkthrough</span>
            <span className="block text-[11.5px] text-indigo-700/70 dark:text-indigo-300/70">
              {level.steps.length} steps · or press Space
            </span>
          </span>
          <ArrowRight className="size-4 text-indigo-400 transition group-hover:translate-x-0.5" />
        </button>
      )}
      {level.steps.length > 1 && (
        <button
          type="button"
          onClick={onPredict}
          className="group flex w-full items-center gap-3 rounded-xl border border-violet-200 bg-violet-50/50 px-3.5 py-3 text-left transition hover:border-violet-300 hover:bg-violet-50 dark:border-violet-500/30 dark:bg-violet-500/10 dark:hover:border-violet-500/50"
        >
          <Brain className="size-5 shrink-0 text-violet-600 dark:text-violet-400" />
          <span className="flex-1">
            <span className="block text-[13px] font-medium text-violet-900 dark:text-violet-200">Test yourself in Predict mode</span>
            <span className="block text-[11.5px] text-violet-700/70 dark:text-violet-300/70">Guess each next step before it plays · press P</span>
          </span>
          <ArrowRight className="size-4 text-violet-400 transition group-hover:translate-x-0.5" />
        </button>
      )}
      <div className="space-y-1.5">
        <SectionLabel>In this diagram</SectionLabel>
        <ul className="-mx-2">
          {level.nodes.map((n) => {
            const v = nodeVisual(n);
            const Icon = v.icon;
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => onSelect(n.id)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] transition hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  <span className={clsx("grid size-6 place-items-center rounded-md", v.tile)}>
                    <Icon className="size-3.5" />
                  </span>
                  <span className="flex-1 truncate">{n.label}</span>
                  {n.subDiagram && <Layers className="size-3.5 text-zinc-400" aria-label="Has drill-down" />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function StepSection({
  step,
  steps,
  index,
  total,
  level,
  focusId,
  onSelect,
}: {
  step: DiagramStep;
  steps: DiagramLevel["steps"];
  index: number;
  total: number;
  level: DiagramLevel;
  focusId: string | null;
  onSelect: (id: string) => void;
}) {
  // On the first step everything is "new", so nothing is flagged as changed.
  const changed = index === 0 ? new Set<string>() : changedKeys(steps, index);
  const series = numericSeries(steps, index);
  const previous = steps[index - 1]?.stateSnapshot;
  const activeNodes = step.activeNodeIds
    .map((id) => level.nodes.find((n) => n.id === id))
    .filter((n): n is DiagramNode => n !== undefined);

  return (
    <section className="animate-in space-y-3" aria-live="polite">
      <div>
        <p className="flex items-center gap-2 text-[12.5px] font-medium text-zinc-500 tabular-nums">
          <span aria-hidden className="size-3.5 rounded-full border-[3px] border-indigo-600 bg-white shadow-[0_0_0_4px_rgb(68_76_231_/_0.18)] dark:border-indigo-400 dark:bg-zinc-950" />
          Stop {step.stepNumber} of {total}
        </p>
        {step.title && <h2 className="mt-1 text-[22px] leading-tight font-semibold tracking-[-0.02em]">{step.title}</h2>}
      </div>
      <Narration text={step.narration} className="text-[16.5px] leading-[1.6] text-pretty text-zinc-800 dark:text-zinc-200" />
      {activeNodes.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {activeNodes.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onSelect(n.id)}
              className={clsx(
                "rounded-full border px-2.5 py-0.5 text-[11.5px] transition",
                n.id === focusId
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-500/50 dark:bg-indigo-500/15 dark:text-indigo-200"
                  : "border-zinc-200 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-700",
              )}
            >
              {n.label}
            </button>
          ))}
        </div>
      )}
      {step.stateSnapshot && <StateSnapshot state={step.stateSnapshot} changed={changed} series={series} previous={previous} />}
    </section>
  );
}

function NodeSection({
  node,
  pinned,
  onClear,
  onDrillDown,
}: {
  node: DiagramNode;
  pinned: boolean;
  onClear: () => void;
  onDrillDown: (id: string) => void;
}) {
  const v = nodeVisual(node);
  const Icon = v.icon;
  return (
    <section className="space-y-3 border-t border-zinc-200 pt-5 first:border-t-0 first:pt-0 dark:border-zinc-800">
      <div className="flex items-start gap-3">
        <span className={clsx("grid size-9 shrink-0 place-items-center rounded-lg", v.tile)}>
          <Icon className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em]">{node.label}</h2>
            <Tag>{v.label}</Tag>
          </div>
          {node.description && (
            <p className="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">
              <InlineText text={node.description} />
            </p>
          )}
        </div>
        {pinned && (
          <button
            type="button"
            onClick={onClear}
            className="grid size-7 shrink-0 place-items-center rounded-md text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
            title="Close (Esc)"
            aria-label="Close node details"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {node.payload?.kind === "code" && <CodeBlock payload={node.payload} />}
      {node.payload?.kind === "markdown" && <MarkdownNotes payload={node.payload} />}

      {node.subDiagram && (
        <button
          type="button"
          onClick={() => onDrillDown(node.id)}
          className="group flex w-full items-center gap-3 rounded-xl border border-zinc-200 px-3.5 py-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-zinc-800 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/5"
        >
          <Layers className="size-4 shrink-0 text-indigo-500" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium">{node.subDiagram.meta.title}</span>
            <span className="block text-[11.5px] text-zinc-500">
              {node.subDiagram.nodes.length} nodes · {node.subDiagram.steps.length} steps
            </span>
          </span>
          <ArrowRight className="size-4 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-500" />
        </button>
      )}
    </section>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-md border border-zinc-200 px-1.5 py-px text-[10.5px] font-medium text-zinc-500 capitalize dark:border-zinc-800 dark:text-zinc-400">
      {children}
    </span>
  );
}
