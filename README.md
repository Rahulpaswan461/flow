# Flow

Flow turns code, a GitHub repo or a plain question into an interactive, step-by-step walkthrough. You can play it, step through it, and share it as a link.

The repo has three parts:

| Folder | What it is |
| --- | --- |
| `apps/web` | The website: landing page, "Explain" box and the walkthrough player (Next.js). |
| `packages/schema` | The diagram format, shared by the website and the MCP server. |
| `packages/mcp-server` | `explainer-mcp`, an MCP server so Claude Desktop, Cursor, Codex or Antigravity can make walkthroughs for you. |

---

## 1. What you need

- **Node.js 22 or newer.** Check with `node -v`. Get it from [nodejs.org](https://nodejs.org).
- **pnpm 10.** The easiest way is Corepack, which ships with Node:

  ```bash
  corepack enable
  pnpm -v        # should print 10.x
  ```

  If `corepack` isn't available, run `npm install -g pnpm@10` instead.
- **Git**, to clone the repo.

Use pnpm for every command below. npm and yarn won't work, because this is a pnpm workspace.

## 2. Clone and install

```bash
git clone <repo-url> flow-diagram
cd flow-diagram
pnpm install
```

## 3. Build once

The website imports the shared `schema` package, so build it before the first run:

```bash
pnpm build
```

This builds all three parts. It takes about a minute the first time.

## 4. Add your API key

The "Explain" box needs an AI provider. The simplest option is a free [Groq](https://console.groq.com/keys) key.

Create a file called `.env` in the **repo root** (the same folder as this README):

```bash
cp apps/web/.env.example .env
```

Then open `.env` and fill in at least this line:

```env
GROQ_API_KEY=gsk_your_key_here
```

The other settings are optional:

| Variable | What it does | Default |
| --- | --- | --- |
| `GROQ_API_KEY` | Turns on the free trial, so visitors can use the site without their own key. | empty (visitors must add a key) |
| `GROQ_MODEL` | Which Groq model to use. | `openai/gpt-oss-120b` |
| `FREE_TRIAL_DAILY_LIMIT` | Free walkthroughs per visitor per day. | `20` |
| `GROQ_MAX_TOKENS` | Max output tokens per request. Lower it if your Groq plan has a small limit. | `32000` |
| `ANTHROPIC_API_KEY` | Used only when `GROQ_API_KEY` is empty. | empty |
| `GITHUB_TOKEN` | Raises the GitHub rate limit for the "GitHub repo" source (60 to 5,000 requests an hour). | empty |

`.env` is in `.gitignore`, so your key is never committed. Without any key the site still runs: the examples and the player work, and visitors can paste their own Groq key in the "Use your own API key" dialog.

## 5. Run the website

```bash
pnpm --filter @flow-diagram/web dev
```

Open [http://localhost:3000](http://localhost:3000).

- `/` is the landing page. Try the **Explain** box with some code, a GitHub URL or a question.
- `/v` is the walkthrough player. Shared links look like `/v#data=…`. The whole walkthrough lives in the link, so nothing is stored on a server.

To run it the way it runs in production:

```bash
pnpm build
pnpm --filter @flow-diagram/web start
```

## 6. Use it from your AI assistant (optional)

The MCP server lets your AI assistant create a walkthrough and hand you a link. Keep the website running (step 5) so the links open.

```bash
# Preview what will change
node packages/mcp-server/dist/cli.js init --local --dry-run

# Add Flow to Claude Desktop, Cursor, Codex and Antigravity (whichever are installed)
node packages/mcp-server/dist/cli.js init --local
```

Then:

- **Claude Desktop:** quit it fully (menu bar, Quit) and reopen it. Ask: *"Visually explain how React re-renders after setState."*
- **Cursor:** open Settings, then MCP, and check that **explainer** has a green dot. In Agent mode, ask: *"Use create_visual_explanation to walk me through how src/auth works."*
- **Codex:** start a new session and run `/mcp` to check that **explainer** is listed.
- **Antigravity:** reopen it, then check **MCP Servers → Manage MCP Servers** in the agent panel's **…** menu.

Once `explainer-mcp` is on npm, anyone can do the same without cloning: `npx explainer-mcp init`.

To undo it, run `node packages/mcp-server/dist/cli.js remove`. More detail is in [packages/mcp-server/README.md](packages/mcp-server/README.md).

## 7. Check that everything works

```bash
pnpm test        # tests for all three parts
pnpm typecheck   # TypeScript checks
```

## Deploy to Vercel

1. Push the repo to GitHub and import it in Vercel.
2. In **Settings, Build and Deployment**:
   - **Root Directory:** `apps/web`
   - Leave **Install Command** and **Build Command** without overrides. `apps/web/vercel.json` already sets them to use pnpm and to build the shared `schema` package first.
   - **Node.js Version:** 22.x or newer.
3. In **Settings, Environment Variables**, add:
   - `ENABLE_EXPERIMENTAL_COREPACK` = `1` (makes Vercel use the pnpm version pinned in `package.json`)
   - `GROQ_API_KEY` = your key, plus any optional variables from step 4
4. Redeploy. If an old failed build is cached, untick **Use existing Build Cache** when redeploying.

If the build log shows `npm install` or `No Next.js version detected`, Vercel is not using pnpm. Check that Root Directory is `apps/web`, that no Install Command override is set, and that `ENABLE_EXPERIMENTAL_COREPACK=1` is present.

Note: the free-trial daily limit is counted in memory, so on Vercel it resets whenever a new server instance starts. Treat it as a soft limit.

## Common problems

| Problem | Fix |
| --- | --- |
| `Cannot find module '@flow-diagram/schema'` | Run `pnpm build` once (step 3). |
| The site asks for an API key even though you set one | Make sure the file is named exactly `.env`, sits in the repo root, and the line is `GROQ_API_KEY=…` with no spaces or quotes. Restart the dev server after editing it. |
| "You've used today's free walkthroughs" | You hit `FREE_TRIAL_DAILY_LIMIT`. Raise it in `.env`, or restart the server (the count is kept in memory). |
| Port 3000 is busy | Run `pnpm --filter @flow-diagram/web dev -p 3001`. If you use the MCP server, also set `EXPLAINER_BASE_URL=http://localhost:3001` for it. |
| The MCP tool doesn't show in Claude Desktop | Quit Claude Desktop completely and reopen. Logs are in `~/Library/Logs/Claude/mcp-server-explainer.log` on macOS. |
| `pnpm: command not found` | Run `corepack enable`, or `npm install -g pnpm@10`. |

## Project scripts

Run these from the repo root:

| Command | What it does |
| --- | --- |
| `pnpm install` | Install everything. |
| `pnpm build` | Build all packages and the website. |
| `pnpm dev` | Run every package in watch mode, the website included. |
| `pnpm test` | Run all tests. |
| `pnpm typecheck` | Type-check everything. |
| `pnpm --filter @flow-diagram/web dev` | Run only the website. |
