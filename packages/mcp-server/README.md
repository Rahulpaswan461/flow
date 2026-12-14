# explainer-mcp

An MCP server with one tool, `create_visual_explanation`. Your AI assistant describes a codebase, an architecture or a concept as a diagram, the server validates it against `@flow-diagram/schema`, and you get back a link to an interactive, step-by-step viewer.

The diagram is compressed (lz-string) into the link's `#data=` fragment, so nothing is uploaded: browsers never send the fragment to the server.

## Test it locally (before it is on npm)

```bash
# 1. From the repo root: install and build everything
pnpm install
pnpm build

# 2. Start the viewer (links point at http://localhost:3000/v by default)
pnpm --filter @flow-diagram/web dev

# 3. Register this checkout with Claude Desktop and Cursor
node packages/mcp-server/dist/cli.js init --local --dry-run   # preview
node packages/mcp-server/dist/cli.js init --local
```

`--local` writes an entry that runs this checkout with an absolute `node` path, which also avoids GUI apps not seeing an nvm/fnm `PATH`. Then:

- **Claude Desktop:** quit it completely (menu bar → Quit, not just closing the window) and reopen. The tool appears under the tools (slider) icon. Ask: *"Visually explain how React re-renders after setState."*
- **Cursor:** open Settings → MCP (or Tools & Integrations) and check that **explainer** shows a green dot and one tool. In Agent mode, ask: *"Use create_visual_explanation to walk me through how src/auth works."*

The assistant replies with a link. Open it while the viewer is running.

### Other ways to poke at it

```bash
pnpm --filter explainer-mcp test        # unit, in-memory MCP client, init on temp homes, real stdio e2e
pnpm --filter explainer-mcp inspect     # MCP Inspector UI; paste examples/react-usestate.json as the arguments
node packages/mcp-server/dist/cli.js config   # JSON entry to paste into Windsurf, VS Code, etc.
node packages/mcp-server/dist/cli.js remove   # undo init (configs are backed up first)
```

## Once published

```bash
npx explainer-mcp init                                   # Claude Desktop + Cursor, whichever are installed
npx explainer-mcp init --client cursor
npx explainer-mcp init --base-url https://explain.example.com   # hosted viewer
```

That writes:

```json
{ "mcpServers": { "explainer": { "command": "npx", "args": ["-y", "explainer-mcp@latest"] } } }
```

On Windows the command is `cmd /c npx …` because GUI apps can't launch the `npx.cmd` shim directly.

## What `init` does

| Client | Config file it looks for |
| --- | --- |
| Claude Desktop, macOS | `~/Library/Application Support/Claude/claude_desktop_config.json` |
| Claude Desktop, Windows | `%APPDATA%\Claude\claude_desktop_config.json`, then the Microsoft Store path under `%LOCALAPPDATA%\Packages\Claude_pzs8sxrjxfjjc\…` |
| Claude Desktop, Linux | `$XDG_CONFIG_HOME/Claude/claude_desktop_config.json` (default `~/.config`) |
| Cursor, all OSes | `~/.cursor/mcp.json` |

- A client counts as installed if its config file **or** its folder exists. Clients that aren't installed are skipped unless you name them with `--client`.
- An existing file is copied to `<file>.backup-YYYYMMDD-HHMMSS` before it changes, and the new file is written atomically (temp file + rename).
- Only `mcpServers.explainer` is touched. Other servers and keys are kept.
- A file that isn't valid JSON is never overwritten. `init` reports it and exits with code 1.
- Running `init` twice is a no-op (`already set up`).

## Configuration

| Env var | Default | Meaning |
| --- | --- | --- |
| `EXPLAINER_BASE_URL` | `http://localhost:3000` | Viewer origin (or full `/v` URL). Must be http(s). Links are `<base>/v#data=…`. |

## Troubleshooting

- **Tool doesn't show up:** check the logs. Claude Desktop on macOS writes `~/Library/Logs/Claude/mcp-server-explainer.log`; on Windows look in `%APPDATA%\Claude\logs`. The server prints `explainer-mcp … ready on stdio` to stderr when it starts.
- **"Input validation error":** this is expected when the model sends a diagram that breaks a rule. The error lists each problem with its path (for example `Edge 'e1' target 'x' is not a node on this level. at edges[0].target`), and models normally fix it and call again.
- **Link opens a blank page:** the local viewer isn't running, or the link was cut off. Links over about 8,000 characters trigger a warning in the tool result.

## Layout

```
src/
  cli.ts       commander CLI: serve (default), init, remove, config
  server.ts    McpServer + stdio transport; registers the tool
  tool.ts      tool description (the LLM-facing prompt), link building, summary
  config.ts    EXPLAINER_BASE_URL parsing
  clients.ts   Claude Desktop / Cursor config locations per OS
  init.ts      server entry, safe merge, backup, atomic write, remove
  version.ts
test/server.test.ts
examples/react-usestate.json
tsup.config.ts  bundles @flow-diagram/schema into dist so the npm package has no workspace deps
```
