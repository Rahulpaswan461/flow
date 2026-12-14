import type { CodePayload } from "@flow-diagram/schema";
import type { HighlighterCore } from "shiki";

const THEMES = { light: "github-light", dark: "github-dark-default" } as const;
let highlighter: Promise<HighlighterCore> | null = null;

async function getHighlighter(): Promise<HighlighterCore> {
  highlighter ??= import("shiki").then(({ createHighlighter }) =>
    createHighlighter({ themes: [THEMES.light, THEMES.dark], langs: [] }),
  );
  return highlighter;
}

/** Language ids that shiki ships, with a fallback to plain text. */
async function ensureLanguage(hl: HighlighterCore, lang: string): Promise<string> {
  const { bundledLanguages } = await import("shiki");
  if (!(lang in bundledLanguages)) return "text";
  if (!hl.getLoadedLanguages().includes(lang)) {
    await hl.loadLanguage(bundledLanguages[lang as keyof typeof bundledLanguages]);
  }
  return lang;
}

/**
 * Highlight a code payload to HTML with dual light/dark colours. Each line
 * carries its real file line number in `data-line`, and lines listed in
 * `highlightLines` get the `hl` class. Shiki escapes the source text.
 */
export async function highlightPayload(payload: CodePayload): Promise<string> {
  const hl = await getHighlighter();
  const lang = await ensureLanguage(hl, payload.language);
  const firstLine = payload.lineNumbers?.start ?? 1;
  const marked = new Set(payload.highlightLines ?? []);
  return hl.codeToHtml(payload.snippet, {
    lang,
    themes: THEMES,
    defaultColor: "light",
    transformers: [
      {
        line(node, line) {
          const n = firstLine + line - 1;
          node.properties["data-line"] = n;
          if (marked.has(n)) this.addClassToHast(node, "hl");
        },
      },
    ],
  });
}
