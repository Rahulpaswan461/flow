# End-to-end verification checklist

Run from the repo root on Node 22+ with pnpm 10. Items marked **(auto)** are covered by `pnpm test`; the rest are manual.

## 1. Build and tests
- [ ] `pnpm install && pnpm build` finishes with no errors (schema → mcp-server → web).
- [ ] `pnpm typecheck` passes in all 3 packages.
- [ ] `pnpm test` passes: schema 14, explainer-mcp 14, web 18.

## 2. Landing page (`pnpm --filter @flow-diagram/web dev`, open http://localhost:3000)
- [ ] Three templates show: Code flow, System architecture, Non-tech concept, each with node/step counts.
- [ ] **Open** on each template launches `/v#data=…` and renders without console errors.
- [ ] **Edit JSON** loads the template into the editor; the status bar turns green ("Valid · …").
- [ ] Type a stray comma → red "Not valid JSON" with a line/column.
- [ ] Paste `{"meta":{"title":"x"},"nodes":[],"edges":[],"steps":[]}` → red list of problems with paths.
- [ ] Paste a template, then add an edge to a missing node → blue "Ready after N automatic fixes", "see fixes" lists them.
- [ ] Drag a `.json` file onto the editor → it loads (highlighted drop zone while dragging).
- [ ] ⌘/Ctrl+Enter opens a valid diagram. Reloading the page keeps your draft.
- [ ] `/schema.json` returns the JSON Schema. Dark mode toggle works on the landing page.

## 3. Viewer: keyboard
- [ ] → / ← step forward and back; the camera pans to the active nodes and inactive nodes dim.
- [ ] Space plays and pauses (the timeline segment fills while playing; it stops on the last step).
- [ ] Drill into "Token Service", then Esc → back at the top level with the whole graph framed.
- [ ] Click a node, Esc closes it; with nothing open, Esc leaves the sub-diagram, then returns to the overview.
- [ ] F re-frames the whole level at any time (also the ⤢ button).
- [ ] ? (or the keyboard icon) opens the shortcut sheet; Esc closes it. Keys don't fire while typing in an input or a dialog.

## 4. Viewer: recovery and errors
- [ ] **(auto)** A share link whose diagram has an edge to a missing node opens anyway, with a blue "Auto-fixed …" banner listing what was removed.
- [ ] **(auto)** Even unvalidated data can't reach the canvas with dangling edges or step ids (`sanitizeLevelRefs`).
- [ ] Open JSON with a 9-node file → amber banner listing the problems; the current diagram stays on screen.
- [ ] `/v` with no hash → "This link has no diagram" with a link back to `/`.
- [ ] `/v#data=garbage` → "Couldn't open this diagram" message, no crash.
- [ ] A crash inside the canvas or inspector shows an in-panel "hit a problem" card with **Try again**, and the rest of the UI keeps working. (Not covered by automated tests; to try it, throw inside `DiagramNodeCard` temporarily.)

## 5. MCP server
- [ ] **(auto)** `tools/list` advertises `create_visual_explanation` with the full JSON Schema and guidance text.
- [ ] **(auto)** A call with dangling references succeeds and its text starts the fixes list with "Auto-fixed N problem(s)".
- [ ] **(auto)** A call with unfixable problems (missing narration, unknown diagramType) returns `isError` with `- path: message` lines.
- [ ] `node packages/mcp-server/dist/cli.js init --local --dry-run` lists Claude Desktop / Cursor correctly, then run it without `--dry-run`; a `.backup-…` file appears next to each existing config.
- [ ] Restart Claude Desktop / Cursor, ask "Visually explain how JWT refresh tokens work", and open the returned link with the viewer running.
- [ ] `node packages/mcp-server/dist/cli.js remove` takes the entry back out.
