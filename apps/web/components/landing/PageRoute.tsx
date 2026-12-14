"use client";

import clsx from "clsx";
import { useEffect, useState } from "react";

/**
 * On wide screens the page itself is a route: a line down the left margin with a stop for
 * each section, filling blue as you scroll, with the yellow "you are here" marker.
 */
export function PageRoute({ stops }: { stops: { id: string; label: string }[] }) {
  const [progress, setProgress] = useState(0);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      setProgress(max > 0 ? Math.min(1, scrollY / max) : 0);
      let c = 0;
      stops.forEach((s, i) => {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top < innerHeight * 0.45) c = i;
      });
      setCurrent(c);
    };
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
    };
  }, [stops]);

  const at = (i: number) => (stops.length > 1 ? i / (stops.length - 1) : 0);
  const fill = Math.max(at(current), Math.min(progress, at(Math.min(current + 1, stops.length - 1))));

  return (
    <nav
      aria-label="Page sections"
      className="fixed top-24 bottom-10 z-10 hidden w-8 2xl:block"
      style={{ left: "max(20px, calc(50% - 576px - 96px))" }}
    >
      <div className="absolute top-0 bottom-0 left-1/2 w-1.5 -translate-x-1/2 rounded-full bg-rail dark:bg-zinc-800" />
      <div className="absolute top-0 left-1/2 w-1.5 -translate-x-1/2 rounded-full bg-indigo-600 transition-[height] duration-300 dark:bg-indigo-400" style={{ height: `${fill * 100}%` }} />
      {stops.map((s, i) => {
        const here = i === current;
        return (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="group absolute left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center"
            style={{ top: `${at(i) * 100}%` }}
            aria-current={here ? "location" : undefined}
          >
            <span
              className={clsx(
                "block rounded-full border-[4px] transition-all duration-300",
                here ? "size-6 border-ink bg-signal dark:border-zinc-100" : i < current ? "size-4 border-indigo-600 bg-white dark:border-indigo-400 dark:bg-zinc-950" : "size-4 border-rail bg-white dark:border-zinc-700 dark:bg-zinc-950",
              )}
            />
            <span
              className={clsx(
                "absolute left-8 rounded-md px-2 py-1 text-[12.5px] font-semibold whitespace-nowrap transition-opacity",
                "pointer-events-none bg-ink text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 dark:bg-zinc-100 dark:text-zinc-900",
              )}
            >
              {s.label}
            </span>
          </a>
        );
      })}
    </nav>
  );
}
