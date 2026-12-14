# @flow-diagram/web

Interactive viewer for `@flow-diagram/schema` diagrams. Next.js 16 (App Router), Tailwind CSS 4, React Flow 13 and ELK.

## Run it

```bash
# from the repo root (Node 22+, pnpm 10+)
pnpm install
pnpm --filter @flow-diagram/schema build   # the viewer imports the compiled schema
pnpm --filter @flow-diagram/web dev        # http://localhost:3000
# or: pnpm dev   (Turborepo builds the schema first)
```

`/` is the landing page (paste or drop JSON, or open one of three templates). `/v#data=…` is the viewer; MCP links and share links open there. `/schema.json` serves the JSON Schema. Other checks:

```bash
pnpm --filter @flow-diagram/web test        # dataset validity, share-link round trip, ELK no-overlap
pnpm --filter @flow-diagram/web typecheck
pnpm --filter @flow-diagram/web build
```

## Using it

| Action | Mouse | Keyboard |
| --- | --- | --- |
| Play / pause the walkthrough | ▶ in the bottom bar | Space |
| Next / previous step | ⏭ ⏮ or click a timeline segment | → / ← |
| Inspect a node | click it | Esc closes |
| Drill into a node's sub-diagram | "Drill down" pill, double-click, or the inspector card | |
| Go back up | breadcrumbs | Esc (after closing any open node) |
| Fit the diagram to the screen | ⤢ button | F |
| Show all shortcuts | keyboard icon | ? |
| Load your own diagram | Open JSON | |
| Share | Share → Link (everything in the URL hash) or JSON | |

## How it is built

```
app/
  layout.tsx            fonts, KaTeX CSS, no-flash theme script
  page.tsx              renders <Viewer> with the mock dataset
  globals.css           Tailwind 4 theme, edge colours, Shiki and Markdown styles
components/viewer/
  Viewer.tsx            state: diagram, drill-down path, step, selection, playback, keyboard, share-hash loading
  FlowCanvas.tsx        React Flow canvas, camera follows active nodes, legend, zoom controls
  DiagramNodeCard.tsx   custom node: icon, title, badge, description, drill-down pill
  FlowEdge.tsx          edge drawn along ELK's orthogonal route, label at ELK's label box
  Inspector.tsx         step narration + state, node details, level overview
  CodeBlock.tsx         Shiki highlighting, real line numbers, highlighted lines, copy
  MarkdownNotes.tsx     GFM + KaTeX math, raw HTML disabled
  StateSnapshot.tsx     variable table, keys changed since the last step marked
  PlaybackBar.tsx       floating transport with a clickable, auto-filling timeline
  Breadcrumbs.tsx       drill-down trail
  ShareDialog.tsx       lz-string link (+ current level/step) and JSON copy/download
  ThemeToggle.tsx, InlineText.tsx
lib/
  layout.ts             ELK layered layout; tries both directions and keeps the one that fits the canvas
  share.ts              encode/decode `#d=` links; every decoded link is validated by the schema
  diagram.ts            path resolution, state diffs, autoplay timing
  highlight.ts          lazy Shiki highlighter with dual light/dark themes
  visuals.ts            icons and colours per node type and data-flow type
data/                   templates: react-usestate (code flow), jwt-auth (architecture), photosynthesis (concept)
components/landing/     Landing.tsx: template cards, live-validated JSON editor with drag-and-drop
app/v/, app/schema.json/  viewer route and JSON Schema endpoint
```


## Explain with Claude (Step 5)

The landing page can generate diagrams from pasted code, a public GitHub URL or a topic via `POST /api/explain`.

- **Free trial on Groq (recommended):** copy `.env.example` to `.env.local` (or `.env`) and set `GROQ_API_KEY`. Visitors can then generate walkthroughs with no key. Default model `openai/gpt-oss-120b` (override with `GROQ_MODEL`), JSON mode, up to `FREE_TRIAL_DAILY_LIMIT` (default 20) walkthroughs per visitor IP per day, counted in memory.
- **Bring your own key:** a visitor can always add their own Anthropic key in the page. It stays in their browser (`localStorage`), is sent per request in the `x-anthropic-key` header, and takes priority over the free trial. The server never stores it.
- **Server Anthropic key:** `ANTHROPIC_API_KEY` is used only when `GROQ_API_KEY` is empty.
- `GITHUB_TOKEN` (optional) raises GitHub's API limit for repo links.

The route streams newline-delimited JSON events (`status`, `progress`, `done`, `error`). The diagram is validated and repaired with `repairDiagram`; if it's still invalid, Claude gets one retry with the exact problems.
