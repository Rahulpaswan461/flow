"use client";

import clsx from "clsx";
import { ChevronRight, Home } from "lucide-react";
import type { Crumb } from "@/lib/diagram";

export function Breadcrumbs({ crumbs, onNavigate }: { crumbs: Crumb[]; onNavigate: (depth: number) => void }) {
  return (
    <nav aria-label="Diagram levels" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-0.5 text-[13px]">
        {crumbs.map((crumb, depth) => {
          const last = depth === crumbs.length - 1;
          return (
            <li key={`${depth}-${crumb.nodeId ?? "root"}`} className={clsx("flex min-w-0 items-center gap-0.5", !last && "shrink-[2]")}>
              {depth > 0 && <ChevronRight className="size-3.5 shrink-0 text-zinc-300 dark:text-zinc-600" aria-hidden />}
              <button
                type="button"
                onClick={() => onNavigate(depth)}
                disabled={last}
                aria-current={last ? "page" : undefined}
                title={crumb.title}
                className={clsx(
                  "flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 transition",
                  last
                    ? "font-medium text-zinc-900 dark:text-zinc-100"
                    : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100",
                )}
              >
                {depth === 0 && <Home className="size-3.5 shrink-0" aria-hidden />}
                <span className="truncate">{crumb.title}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
