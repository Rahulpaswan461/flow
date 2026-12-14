"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Route-level fallback for anything the per-panel boundaries didn't catch. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="grid h-dvh place-items-center px-6">
      <div className="max-w-sm text-center">
        <h1 className="text-[15px] font-semibold">Something went wrong</h1>
        <p className="mt-1 text-[13px] text-zinc-500">{error.message || "An unexpected error occurred."}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button type="button" onClick={reset} className="rounded-lg bg-zinc-900 px-3 py-1.5 text-[13px] font-medium text-white dark:bg-white dark:text-zinc-900">
            Try again
          </button>
          <Link href="/" className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[13px] font-medium dark:border-zinc-800">
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
