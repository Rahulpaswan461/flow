"use client";

import type { Diagram } from "@flow-diagram/schema";
import {
  Check,
  HelpCircle,
  KeyRound,
  Plug,
  ShieldCheck,
  Code2,
  GitBranch,
  Lightbulb,
  PlayCircle,
  Sparkles,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { ThemeToggle, useTheme } from "@/components/viewer/ThemeToggle";
import { type Template, TEMPLATES } from "@/data/templates";
import { buildShareUrl } from "@/lib/share";
import { AssistantDemo, InstallCommand } from "./AssistantDemo";
import { ExplainBox, type Tab } from "./ExplainBox";
import { FaqList, type FaqItem } from "./FaqList";
import { HeroDemo } from "./HeroDemo";
import { HowItWorks } from "./HowItWorks";
import { stats } from "./JsonEditor";
import { ViewerTour } from "./ViewerTour";

const RECENT_KEY = "flow:recent";

/* One hue per example, all drawn from the same cool family plus one warm note. */
const TEMPLATE_ACCENT: Record<Template["id"], { bar: string; chip: string }> = {
  algorithm: {
    bar: "from-indigo-500 to-violet-500",
    chip: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
  },
  "code-flow": {
    bar: "from-sky-500 to-teal-400",
    chip: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
  },
  architecture: {
    bar: "from-violet-500 to-fuchsia-500",
    chip: "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  },
  concept: {
    bar: "from-teal-500 to-emerald-400",
    chip: "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
  },
};

const TOPICS = [
  "Two Sum",
  "React useState",
  "JWT login",
  "Photosynthesis",
  "Binary search",
  "How Git merges",
  "Kafka consumers",
  "Compound interest",
  "Dijkstra's algorithm",
  "Python decorators",
  "A URL shortener at scale",
  "How vaccines work",
  "Rust ownership",
  "OAuth sign-in",
];

const ASSISTANT_STEPS = [
  {
    title: "Run one command",
    body: "It finds Claude Desktop, Cursor, Codex and Antigravity on your computer and adds Flow to each one. Your settings are backed up first.",
  },
  {
    title: "Restart your assistant",
    body: "Flow now shows up in its list of tools. There's nothing else to configure.",
  },
  {
    title: "Ask in plain words",
    body: "Try “Explain how auth works in this repo, visually.” The reply includes a link to a walkthrough of your own code.",
  },
];

const FAQ: FaqItem[] = [
  {
    q: "What exactly is Flow?",
    icon: HelpCircle,
    a: "Flow turns code, a GitHub repository or any question into an interactive diagram you step through like a short lesson. Each step highlights the parts involved, explains what happens and why, and shows the real code and values at that moment.",
  },
  {
    q: "What is MCP, and do I need it?",
    icon: Plug,
    a: "MCP (Model Context Protocol) is the standard way AI assistants such as Claude Desktop, Cursor, Codex and Antigravity use extra tools. You don't need it to use Flow: this website works on its own. MCP is for people who'd like their assistant to answer with Flow walkthroughs while they work.",
  },
  {
    q: "Do I need an account or an API key?",
    icon: KeyRound,
    a: "No account and no key. You can explain your own code, repos and questions for free, up to a daily limit. If you have your own provider key you can add it to skip the limit; it stays in your browser and is only sent with your requests.",
  },
  {
    q: "Is my code stored anywhere?",
    icon: ShieldCheck,
    a: "No. A walkthrough lives entirely inside its link, compressed into the URL. Nothing is saved on a server, and only public GitHub repos can be read.",
  },
  {
    q: "What can it explain?",
    icon: Lightbulb,
    a: "Algorithms, application code in any common language, system architecture, and non-technical ideas from biology to finance. Pick New to this, Developer or Expert to match the depth to you.",
  },
];

interface Recent {
  title: string;
  stats: string;
  href: string;
  at: number;
}

export function Landing() {
  const router = useRouter();
  const [theme, setTheme] = useTheme();
  const [tab, setTab] = useState<Tab>("code");
  const [json, setJson] = useState("");
  const [launching, setLaunching] = useState(false);
  const [recent, setRecent] = useState<Recent[]>([]);
  const explainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      setRecent(
        JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as Recent[],
      );
    } catch {}
  }, []);

  const launch = (diagram: Diagram, remember = false) => {
    setLaunching(true);
    const url = buildShareUrl(
      { diagram, path: [], step: -1 },
      window.location.origin,
    );
    const href = url.slice(window.location.origin.length);
    if (remember) {
      const next = [
        {
          title: diagram.meta.title,
          stats: stats(diagram),
          href,
          at: Date.now(),
        },
        ...recent.filter((r) => r.title !== diagram.meta.title),
      ].slice(0, 6);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {}
    }
    router.push(href);
  };

  const removeRecent = (at: number) => {
    const next = recent.filter((r) => r.at !== at);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {}
  };

  const goExplain = (t?: Tab) => {
    if (t) setTab(t);
    explainRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const byId = (id: Template["id"]) =>
    TEMPLATES.find((t) => t.id === id)!.diagram;

  return (
    <div className="min-h-dvh bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <a
        href="#explain"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to the explain box
      </a>

      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/80 backdrop-blur-lg dark:border-zinc-800/80 dark:bg-zinc-950/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5 sm:px-8">
          <a
            href="#top"
            className="flex items-center gap-2.5"
            aria-label="Flow, back to top"
          >
            <Logo />
            <span className="text-[17px] font-semibold tracking-[-0.02em]">
              Flow
            </span>
          </a>
          <nav
            className="hidden items-center gap-1 text-[14px] md:flex"
            aria-label="Sections"
          >
            {[
              ["#how", "How it works"],
              ["#tour", "Product tour"],
              ["#assistant", "AI assistants"],
              ["#examples", "Examples"],
              ["#faq", "FAQ"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-md px-3 py-1.5 font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle theme={theme} onChange={setTheme} />
            <button
              type="button"
              onClick={() => goExplain()}
              className="btn-brand rounded-lg px-4 py-2 text-[14px] font-semibold"
            >
              Try it free
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section id="top" className="relative scroll-mt-16 overflow-hidden">
          <div
            aria-hidden
            className="aurora pointer-events-none absolute inset-0"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgb(16_24_40_/_0.07)_1px,transparent_1px)] [mask-image:linear-gradient(to_bottom,black,transparent_85%)] bg-[size:22px_22px] dark:bg-[radial-gradient(circle,rgb(255_255_255_/_0.06)_1px,transparent_1px)]"
          />
          <div className="relative mx-auto grid max-w-6xl gap-x-14 gap-y-14 px-5 pt-16 pb-20 sm:px-8 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center">
            <div>
              <a
                href="#assistant"
                className="inline-flex items-center gap-2 rounded-full border border-indigo-200/70 bg-white/80 py-1 pr-3 pl-1 text-[13px] font-medium text-zinc-700 shadow-sm backdrop-blur transition hover:border-indigo-300 dark:border-indigo-400/20 dark:bg-zinc-900/70 dark:text-zinc-300"
              >
                <span className="bg-brand rounded-full px-2 py-px text-[12px] font-semibold text-white">
                  New
                </span>
                Now works in Claude, Cursor, Codex and Antigravity
              </a>
              <h1 className="mt-6 text-[40px] leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-[54px]">
                Turn any code, repo or question into{" "}
                <span className="text-brand">a walkthrough you can play.</span>
              </h1>
              <p className="mt-6 max-w-[34rem] text-[18px] leading-[1.6] text-zinc-600 dark:text-zinc-400">
                Flow maps the few parts that matter and explains them one step
                at a time, with the real code and live values beside you. Like a
                patient senior engineer at a whiteboard.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => goExplain()}
                  className="btn-brand rounded-lg px-5 py-3 text-[15px] font-semibold active:scale-[0.98]"
                >
                  Try it free
                </button>
                <button
                  type="button"
                  onClick={() => launch(byId("algorithm"))}
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 py-3 text-[15px] font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <PlayCircle className="size-4" /> Open a sample walkthrough
                </button>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-zinc-600 dark:text-zinc-400">
                {[
                  "No sign-up",
                  "Nothing stored on a server",
                  "Any language or topic",
                ].map((t) => (
                  <li key={t} className="inline-flex items-center gap-1.5">
                    <span className="grid size-[18px] place-items-center rounded-full bg-teal-500/12 text-teal-600 dark:bg-teal-400/15 dark:text-teal-300">
                      <Check className="size-3" strokeWidth={3} />
                    </span>{" "}
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <HeroDemo />
          </div>
        </section>

        {/* Topics strip */}
        <div className="border-y border-zinc-200/80 bg-white/60 py-4 dark:border-zinc-800 dark:bg-zinc-900/40">
          <div className="mx-auto flex max-w-6xl items-center gap-6 px-5 sm:px-8">
            <p className="shrink-0 text-[13px] font-medium text-zinc-500">
              People use Flow to understand
            </p>
            <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
              <div className="marquee flex w-max">
                {[0, 1].map((copy) => (
                  <ul
                    key={copy}
                    className="flex shrink-0 items-center gap-2 pr-2"
                    aria-hidden={copy === 1}
                  >
                    {TOPICS.map((t) => (
                      <li
                        key={t}
                        className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-[13px] font-medium whitespace-nowrap text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        {t}
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* How it works */}
        <section id="how" className="scroll-mt-16">
          <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
            <SectionHead
              kicker="How it works"
              title="From confused to clear in about a minute"
            />
            <HowItWorks onOpen={() => launch(byId("architecture"))} />
          </div>
        </section>

        {/* Product tour */}
        <section id="tour" className="tour-band scroll-mt-16 border-y border-indigo-100 dark:border-white/[0.06]">
          <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
            <SectionHead
              kicker="Product tour"
              title="Everything you need to actually understand it"
            >
              One screen with the map, the explanation and the real code, moving
              together. Hover or tap a marker to see what each part does.
            </SectionHead>
            <div className="mt-12">
              <ViewerTour onOpen={() => launch(byId("algorithm"))} />
            </div>
          </div>
        </section>

        {/* Try it */}
        <section
          ref={explainRef}
          id="explain"
          className="scroll-mt-16 border-t border-zinc-200 dark:border-zinc-800"
        >
          <div className="mx-auto max-w-4xl px-5 py-24 sm:px-8">
            <SectionHead
              kicker="Try it"
              title="Explain your own code, repo or question"
              center
            >
              Choose what you have, press Explain, and your walkthrough opens in
              under a minute. Not sure? Start with one of the samples.
            </SectionHead>
            <div className="mt-12">
              <ExplainBox
                tab={tab}
                onTab={setTab}
                json={json}
                onJson={setJson}
                onLaunch={(d, fixes) => launch(d, fixes !== undefined)}
                launching={launching}
              />
            </div>
            {recent.length > 0 && (
              <div className="mt-10">
                <h3 className="text-[15px] font-semibold">
                  Your recent walkthroughs
                </h3>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {recent.map((r) => (
                    <li
                      key={r.at}
                      className="group flex items-center gap-2 rounded-xl border border-zinc-200 bg-white pr-1.5 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <a href={r.href} className="min-w-0 flex-1 px-4 py-3">
                        <span className="block truncate text-[14.5px] font-medium">
                          {r.title}
                        </span>
                        <span className="text-[13px] text-zinc-500">
                          {r.stats}, {new Date(r.at).toLocaleDateString()}
                        </span>
                      </a>
                      <button
                        type="button"
                        aria-label={`Remove ${r.title}`}
                        onClick={() => removeRecent(r.at)}
                        className="grid size-8 place-items-center rounded-md text-zinc-400 opacity-0 transition group-hover:opacity-100 hover:bg-zinc-100 hover:text-zinc-900 focus:opacity-100 dark:hover:bg-zinc-800"
                      >
                        <X className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* AI assistants (MCP) */}
        <section
          id="assistant"
          className="mist scroll-mt-16 border-t border-zinc-200 dark:border-zinc-800"
        >
          <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-12 px-5 py-24 sm:px-8 lg:grid-cols-2 lg:items-center">
            <div>
              <SectionHead
                kicker="For AI assistants"
                title="Get walkthroughs right inside your AI assistant"
              >
                Already ask your AI assistant to explain code? Flow makes those
                answers playable. It connects through MCP, the standard way AI
                assistants use extra tools. You don&apos;t need to know how it
                works: setup is one command.
              </SectionHead>
              <ol className="mt-10 space-y-6">
                {ASSISTANT_STEPS.map((st, i) => (
                  <li key={st.title} className="flex gap-4">
                    <span className="bg-brand grid size-8 shrink-0 place-items-center rounded-full text-[14px] font-semibold text-white shadow-[0_4px_12px_-4px_rgb(99_70_230_/_0.6)]">
                      {i + 1}
                    </span>
                    <div className="min-w-0 pt-1">
                      <h3 className="text-[16px] font-semibold">{st.title}</h3>
                      <p className="mt-1 text-[15px] leading-[1.6] text-zinc-600 dark:text-zinc-400">
                        {st.body}
                      </p>
                      {i === 0 && (
                        <div className="mt-3 max-w-[26rem]">
                          <InstallCommand />
                          <p className="mt-2 text-[13px] text-zinc-500">
                            Needs Node.js 22 or newer. To undo it, run the same
                            command with{" "}
                            <code className="font-mono">remove</code>.
                          </p>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <AssistantDemo onOpen={() => launch(byId("architecture"))} />
          </div>
        </section>

        {/* Examples */}
        <section
          id="examples"
          className="scroll-mt-16 border-t border-zinc-200 dark:border-zinc-800"
        >
          <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
            <SectionHead
              kicker="Examples"
              title="See a finished walkthrough first"
            >
              Four ready-made examples, from an interview algorithm to how a
              leaf makes sugar. No key needed.
            </SectionHead>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {TEMPLATES.map((t) => {
                const Icon =
                  t.id === "algorithm"
                    ? Sparkles
                    : t.id === "code-flow"
                      ? Code2
                      : t.id === "architecture"
                        ? GitBranch
                        : Lightbulb;
                return (
                  <article
                    key={t.id}
                    className="group relative flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white p-5 shadow-[0_1px_2px_rgb(16_24_40_/_0.04)] transition hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-[0_12px_32px_-12px_rgb(16_24_40_/_0.2)] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
                  >
                    <span
                      aria-hidden
                      className={`absolute inset-x-0 top-0 h-1 bg-linear-to-r ${TEMPLATE_ACCENT[t.id].bar}`}
                    />
                    <div className="flex items-center gap-2.5 text-[13px] font-medium text-zinc-500">
                      <span
                        className={`grid size-8 place-items-center rounded-lg ${TEMPLATE_ACCENT[t.id].chip}`}
                      >
                        <Icon className="size-4" />
                      </span>{" "}
                      {t.label}
                    </div>
                    <h3 className="mt-3 text-[16px] leading-snug font-semibold">
                      {t.diagram.meta.title}
                    </h3>
                    <p className="mt-2 flex-1 text-[14px] leading-[1.55] text-zinc-600 dark:text-zinc-400">
                      {t.blurb}
                    </p>
                    <p className="mt-3 text-[12.5px] text-zinc-500">
                      {stats(t.diagram)}
                    </p>
                    <div className="mt-4 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => launch(t.diagram)}
                        className={`inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-[13.5px] font-semibold text-white transition hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200`}
                      >
                        <PlayCircle className="size-4" /> Play
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setJson(JSON.stringify(t.diagram, null, 2));
                          goExplain("json");
                        }}
                        className="text-[13.5px] font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                      >
                        Edit JSON
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          className="mist scroll-mt-16 border-t border-zinc-200 dark:border-zinc-800"
        >
          <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-10 px-5 py-24 sm:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div>
              <SectionHead kicker="FAQ" title="Questions people ask first">
                Short answers about what Flow does, what it needs from you, and
                what happens to your code.
              </SectionHead>
              <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-[15px] font-semibold">Still not sure?</p>
                <p className="mt-1 text-[14.5px] leading-[1.6] text-zinc-600 dark:text-zinc-400">
                  Open a finished walkthrough. It takes ten seconds and needs no
                  key.
                </p>
                <button
                  type="button"
                  onClick={() => launch(byId("algorithm"))}
                  className="btn-brand mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[14px] font-semibold"
                >
                  <PlayCircle className="size-4" /> Open a sample walkthrough
                </button>
              </div>
            </div>
            <FaqList
              items={FAQ.map((f) => ({
                ...f,
                extra:
                  f.q === "What is MCP, and do I need it?" ? (
                    <div className="max-w-[26rem]">
                      <InstallCommand />
                      <p className="mt-2 text-[13px] text-zinc-500">
                        One command adds Flow to Claude Desktop, Cursor, Codex and Antigravity.
                        Restart the app and you&apos;re done.
                      </p>
                    </div>
                  ) : f.q === "Is my code stored anywhere?" ? (
                    <div className="flex items-center gap-2 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-[12.5px] dark:border-zinc-700 dark:bg-zinc-950">
                      <ShieldCheck
                        className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden
                      />
                      <span className="truncate text-zinc-500">
                        …/v#data=
                        <span className="text-indigo-600 dark:text-indigo-300">
                          N4IgdghgtgpiBcIBCA…
                        </span>
                      </span>
                      <span className="ml-auto shrink-0 font-sans text-[12px] text-zinc-500">
                        the whole walkthrough lives here
                      </span>
                    </div>
                  ) : f.q === "What can it explain?" ? (
                    <div className="flex flex-wrap gap-2">
                      {TEMPLATES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => launch(t.diagram)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-[13px] font-medium text-zinc-700 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
                        >
                          <PlayCircle className="size-3.5" aria-hidden />{" "}
                          {t.label}
                        </button>
                      ))}
                    </div>
                  ) : f.q === "Do I need an account or an API key?" ? (
                    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] text-zinc-700 dark:text-zinc-300">
                      {[
                        "No sign-up",
                        "Free walkthroughs every day",
                        "Your own key is optional",
                      ].map((t) => (
                        <li
                          key={t}
                          className="inline-flex items-center gap-1.5"
                        >
                          <Check
                            className="size-4 text-emerald-600 dark:text-emerald-400"
                            aria-hidden
                          />{" "}
                          {t}
                        </li>
                      ))}
                    </ul>
                  ) : undefined,
              }))}
            />
          </div>
        </section>

        {/* Final call to action */}
        <section className="border-t border-zinc-200 dark:border-zinc-800">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <div className="midnight relative overflow-hidden rounded-3xl px-8 py-16 text-center text-white ring-1 ring-white/10 sm:px-14">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgb(255_255_255_/_0.14)_1px,transparent_1px)] bg-[size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
              />
              <h2 className="relative mx-auto max-w-2xl text-[30px] leading-tight font-semibold tracking-[-0.03em] text-balance sm:text-[38px]">
                Got something confusing open right now?
              </h2>
              <p className="relative mx-auto mt-3 max-w-xl text-[17px] text-zinc-300">
                Paste it in. You&apos;ll be stepping through it in about a
                minute.
              </p>
              <div className="relative mt-8 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => goExplain()}
                  className="btn-brand rounded-lg px-5 py-3 text-[15px] font-semibold"
                >
                  Try it free
                </button>
                <a
                  href="#assistant"
                  className="rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-[15px] font-semibold text-white transition hover:bg-white/10"
                >
                  Set up in my AI assistant
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 dark:border-zinc-800">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-5 py-8 text-[14px] text-zinc-500 sm:px-8">
          <span className="flex items-center gap-2 font-medium text-zinc-700 dark:text-zinc-300">
            <Logo className="size-5" /> Flow
          </span>
          <span>
            Walkthroughs live in their links. Nothing is stored on a server.
          </span>
          <a
            href="/schema.json"
            target="_blank"
            className="hover:text-zinc-900 sm:ml-auto dark:hover:text-zinc-100"
          >
            Diagram schema
          </a>
        </div>
      </footer>
    </div>
  );
}

function SectionHead({
  kicker,
  title,
  center,
  children,
}: {
  kicker: string;
  title: string;
  center?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className="inline-flex items-center gap-2 text-[13px] font-semibold tracking-[0.06em] text-indigo-600 uppercase dark:text-indigo-300">
        <span aria-hidden className="bg-brand h-[3px] w-5 rounded-full" />
        {kicker}
      </p>
      <h2 className="mt-3 text-[32px] leading-[1.12] font-semibold tracking-[-0.03em] text-balance sm:text-[40px]">
        {title}
      </h2>
      {children && (
        <p className="mt-4 text-[17px] leading-[1.6] text-zinc-600 dark:text-zinc-400">
          {children}
        </p>
      )}
    </div>
  );
}
