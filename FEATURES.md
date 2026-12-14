# Flow: what it is and what's built

**Flow turns code, GitHub repos and ideas into interactive diagrams you play step by step.**
Instead of reading code line by line or scrolling through a wall of AI text, you get a small map of the 5 to 8 parts that matter, and a narrated walkthrough that lights them up in the order things happen.

**Who it's for:** developers onboarding to a codebase, students learning a concept, and anyone explaining a system to someone else.

## 1. Ways to create an explanation
| Source | How | Status |
|---|---|---|
| Paste code | Landing page → **Code** tab | New in Step 5 |
| GitHub repo, folder or file | Landing page → **GitHub repo** tab (public repos) | New in Step 5 |
| Any topic | Landing page → **Topic** tab | New in Step 5 |
| Diagram JSON | Landing page → **Diagram JSON** tab (paste, drop or upload) | Step 4 |
| From your AI assistant | `npx explainer-mcp init`, then ask Claude Desktop or Cursor to "visually explain…" | Step 3 |
| Templates | Code flow, System architecture, Non-tech concept | Step 4 |

Options on every AI source: a **focus question** and the **level** (New to this / Developer / Expert).

## 2. The viewer (`/v`)
- Auto-laid-out diagram (ELK) with typed node cards and labelled, colour-coded edges.
- **Guided playback**: play/pause, next/previous, active parts highlighted, the rest dimmed, camera follows, edges animate.
- **Drill-down**: nodes with hidden detail open a sub-diagram (up to 4 levels) with breadcrumbs.
- **Inspector**: syntax-highlighted code with real line numbers and highlighted lines, Markdown notes, LaTeX formulas, live state snapshot with changed values marked.
- **Share** a link (the whole diagram is compressed into the URL; nothing stored on a server) and **export JSON**.
- Keyboard: ← → steps, Space play, Esc back out, F fit view, ? shortcuts.
- Light and dark mode.

## 2b. Learning features (new in Step 6)
- **Predict mode** (header button or `P`): before each next step you guess. Steps with a `checkpoint` ask a multiple-choice question (keys 1-4); the rest ask "which part lights up next?" and you click a node. Right answers glow green, wrong guesses amber, and the camera frames both. Score in the header.
- **Walkthrough complete** card: score, a one-line verdict, a clickable recap of every step, Replay, Replay in Predict mode, and "Go deeper" into drill-downs.
- **Live state, drawn**: arrays become cells with their pointers underneath (`i`, `left`, `right`, `mid`…), small maps become chips, numbers get a trend line, changed values flash and show their old value.
- **The "why" sentence** in each narration is highlighted.
- **Timeline**: hover a segment to preview that step, drag along the bar to scrub, and violet dots mark upcoming Predict questions.
- **Sample input chip** on the canvas and in the overview (`meta.sampleInput`).
- **Motion**: nodes ease in, a dot travels along active edges. All of it is off under "reduce motion".
- **Landing**: an "Algorithm" example (Two Sum, with Predict questions) is now the live example, plus a "Looks like: Algorithm / System design / Concept" badge as you type.

## 2c. Visual pedagogy rules (new in Step 6)
- One rulebook (`packages/schema/src/pedagogy.ts`) feeds the website's Claude prompt and the MCP tool description: detect the input type (algorithm, code, system design, concept), 4-7 top-level nodes, 4-8 steps, a label on every edge, a state snapshot on every step, `highlightLines` on code, 1-2 drill-downs for architecture, a concrete sample input for algorithms.
- `lintDiagram()` checks those rules. On the website, rule breaks go back to Claude in the same single fix-up turn as schema errors, and the first valid diagram is kept if the retry fails. In the MCP tool they come back as "quality notes" and the diagram still renders.
- Schema 1.1 is additive: optional `meta.sampleInput` and `step.checkpoint` (`question`, 2-4 `options`, `answerIndex`, `explanation`). 1.0 links still open. Payloads keep `kind` (not `type`).

## 3. Reliability
- Strict schema (v1.0) with automatic repair of small mistakes (bad references, ids, step order), shown as "fixed N things".
- If Claude's diagram is invalid, it's sent back once with the exact problems to fix.
- Error boundaries in the viewer, clear errors for bad links, bad keys, rate limits and missing repos.

## 4. Privacy and cost
- **Bring your own key**: each visitor's Anthropic key is stored only in their browser and passed through per request; the server never stores it.
- Or set `ANTHROPIC_API_KEY` on the server so visitors don't need one (you pay).
- Diagrams live in links. No accounts, no database.
- Model: Claude Opus 5.5 with automatic fallback if a request is declined.

## 5. Not built yet (ideas)
Private repos, try-your-own-input re-tracing, read-aloud narration, "ask about this node", side-by-side comparisons, a saved library, short links, PNG/video export, a VS Code extension.

## 6. Design system (new in Step 7)
"Wayfinding for ideas": a walkthrough is drawn as a transit route. Overpass type (from road signage), cool paper and ink, route blue for travelled steps, signal yellow for "you are here". Landing hero is a live Two Sum route with a station sign; the viewer's timeline is a route with stops, the current part carries the yellow marker. Details and the review against the brief: `DESIGN.md`.

## 7. Landing page that explains itself (new in Step 8)
- Hero says what Flow is in one line, then an animated demo types an input (code, a GitHub repo, a topic), presses Explain and plays the walkthrough it gets back. Tabs jump between the three; pause button; pauses off screen.
- "Explained on Flow" ticker shows the range of topics.
- "This is what you get back": a real screenshot of the player with + markers and callouts (auto-tours, hover or tap to pick).
- "Or get walkthroughs inside your AI assistant": MCP explained in plain words, a 3-stop install route with a copy button, and an animated chat (ask, Flow runs, a walkthrough link comes back that opens the JWT example).
- On very wide screens the page itself is a route in the left margin that fills as you scroll.
- Everything animated respects "reduce motion" (shows the finished state instead).
