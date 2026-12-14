"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  /** Where the error happened, shown in the fallback, e.g. "canvas". */
  area: string;
  /** Changing this value clears the error (e.g. the current level key). */
  resetKey?: string;
  /** Optional escape hatch shown as a second button. */
  onEscape?: { label: string; action: () => void } | undefined;
  children: ReactNode;
}

interface State {
  error: Error | null;
  resetKey: string | undefined;
}

/**
 * Contains a crash to one panel. A bad node in the canvas shouldn't take the
 * inspector, the playback bar or the share dialog down with it.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey !== state.resetKey ? { error: null, resetKey: props.resetKey } : null;
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[viewer] ${this.props.area} crashed`, error, info.componentStack);
  }

  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const { area, onEscape } = this.props;
    return (
      <div role="alert" className="grid h-full place-items-center p-6">
        <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-5 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <AlertTriangle className="mx-auto size-5 text-amber-500" />
          <h2 className="mt-2 text-[14px] font-semibold">The {area} hit a problem</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-zinc-500">
            The rest of the viewer still works. This usually means the diagram has data the {area} didn’t expect.
          </p>
          <pre className="mt-3 max-h-24 overflow-auto rounded-md bg-zinc-50 p-2 text-left font-mono text-[11px] text-zinc-600 dark:bg-zinc-950 dark:text-zinc-400">
            {error.message}
          </pre>
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              <RotateCcw className="size-3.5" /> Try again
            </button>
            {onEscape && (
              <button
                type="button"
                onClick={() => {
                  this.setState({ error: null });
                  onEscape.action();
                }}
                className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[12.5px] font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                {onEscape.label}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
