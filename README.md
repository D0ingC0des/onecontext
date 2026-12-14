# OneContext

**One project memory for every coding agent.**

Teams now run several coding agents at once: Claude Code in the terminal, Codex for background work, Cursor in the
IDE. Each one starts from zero. The team's standards get copied into separate rules files (`CLAUDE.md`,
`AGENTS.md`, …) that drift apart, and a decision made in one agent's session is lost to the next.

OneContext keeps the team's coding standards, architecture decisions (ADRs) and learnings in **one
[Meko](https://mekodata.ai) datapack**. Every agent reads from it and writes to it. A review agent checks each pull
request against that same memory, and every fix a human approves becomes a learning for all agents.

Built for **ContextCon: Remember Everything**, theme 1, *One Memory, Every Coding Agent*.

- **Dashboard (benchmark results):** https://onecontext-dashboard.vercel.app
- **Demo video:** _coming in January_

## What it shows

1. **Teach once, apply everywhere.** Claude Code saves a decision (`memory_add`). In a separate session, Codex finds
   it with `memory_search` and follows it, without anyone repeating it.
2. **Reviews that cite the team's memory.** On every PR, the review agent retrieves the relevant standards from Meko
   and comments with a table: rule, file and line, problem, and the ADR or memory it relied on.
3. **Learnings with a human in the loop.** A 👍 on a review comment turns its violations into learnings. A person
   promotes them to shared knowledge or keeps them private.
4. **Measured, not claimed.** The same tasks run with and without Meko, from clean checkouts, scored by hidden rule
   checks, lint rules, tests and each agent's own token report.

## Rules files per agent vs. one shared memory

| | A rules file per agent | OneContext (one Meko datapack) |
|---|---|---|
| **Where the standards live** | A copy in each agent's file, edited by hand | Once, in the datapack's knowledge base (`context/`) |
| **Keeping agents in sync** | Every change has to be repeated in every file, and copies drift | Every agent reads the same source; the agent files only hold the protocol |
| **A decision made in one session** | Lost when the session ends, unless someone writes it down | `memory_add` saves it; the next agent finds it with `memory_search` |
| **A human correction** | Fixed in that chat only, so the same mistake comes back elsewhere | Saved as a memory, so no other agent repeats it |
| **What gets loaded** | The whole file, on every task, relevant or not | Only what `context_search` returns for the task at hand |
| **Code review** | Reviewer needs its own copy of the rules | The review agent cites the ADR or memory it used, on every PR |
| **Team rules followed** (isolated runs on ofetch, a real repo) | 3 of 15 hidden rule checks | 15 of 15, on Sonnet 5.5, Haiku 5.5 and Codex ([results](bench/realworld/ofetch/RESULTS.md)) |
| **Cost per task** | Lower: no search, fewer turns | About 1.4× to 2.5× higher in these runs: the price of following the rules |

These are first results, not a statistic: two tasks on ofetch, one run per task, mode and model. Every agent shows
the same pattern (5 of 5 checks with Meko, 1 of 5 without). The full benchmark (10 tasks × 2 modes × 2 agents) runs in January,
and its results will appear on the [dashboard](https://onecontext-dashboard.vercel.app).

## How Meko is used

| Meko feature | Where | What for |
|---|---|---|
| **Datapack** | `onecontext-taskapi` | One workspace for the project's standards, decisions and history |
| **Knowledge base** | `context/` uploaded by `scripts/upload-context.mjs` | Style guide, API conventions, 8 ADRs and a review checklist, searched by every agent |
| **Memory** (`memory_add`, `memory_search`) | `CLAUDE.md` / `AGENTS.md` protocol | Decisions and human corrections saved once, recalled by any agent |
| **MCP connection** | Claude Code and Codex | Both agents connected to the same datapack |
| **`context_search`** | agents, review agent | One call across knowledge, memory and past conversations |
| **Learnings** (promote / keep private) | `pnpm learnings` | Approved fixes become collective knowledge |
| **Conversations** | every agent session and review | Each session is stored and searchable |
| **`track_token_usage`** | agents, review agent | Token cost recorded per conversation |
| **Artifacts** (`artifact_put`) | review agent | Each review report stored whole |
| **Self-learning** | Meko portal | Weak searches pointed to a gap; adding `REVIEW_CHECKLIST.md` moved review searches from *mid* to *high* match |
| **Decision traces** | Meko portal | Which standard or memory each answer used |

**Postgres next to the context.** The demo app and the benchmark results live in Postgres (Supabase, schema
`onecontext`), accessed through a dedicated role limited to that schema.

## Repository

```
apps/taskapi          demo API where features are built (Hono, zod, Postgres)
apps/dashboard        benchmark dashboard (Vite + React, Vercel function)
packages/meko-client  typed Meko MCP + REST client, rate limit, Free-quota guard
packages/review-agent PR review against team memory + learnings CLI
packages/bench        baseline vs Meko benchmark runner
context/              the standards and ADRs uploaded to the datapack
bench/                tasks and the baseline agents' notes files
```

## The team standards

Eight rules, each with an ADR and, where possible, an automatic check:

| Id | Rule | Check |
|---|---|---|
| R01 | Errors are `{ code, message }` with the right HTTP status | lint `project/r01-error-format` |
| R02 | Every input parsed with zod at the boundary | lint `project/r02-validate-input` |
| R03 | Soft delete only, never `DELETE FROM` | lint `project/r03-soft-delete` |
| R04 | UTC ISO 8601 timestamps | tests |
| R05 | Cursor pagination, limit ≤ 50 | tests |
| R06 | Plural kebab-case routes, no verbs in paths | lint `project/r06-route-naming` |
| R07 | Strict TypeScript, no `any` | typescript-eslint |
| R08 | Every feature ships with tests | benchmark check |

## Benchmark method

- 10 feature tasks (`bench/tasks.json`), each exercising 2 to 6 rules, plus tasks on a real open-source repository,
  ofetch (`bench/realworld/ofetch/`), scored by hidden checks of team rules the prompt does not mention.
- Each run starts from a fresh git worktree of `main`. `context/` and `bench/` are removed in **both** modes, so the
  only difference is where the agent gets the standards:
  - **Without Meko:** each tool's own notes file (`bench/baseline/`), partial and written separately, as in a real team.
  - **With Meko:** the protocol files (no rules inside) and the Meko MCP.
- Agents run headless and isolated, so the operator's own config, skills and memory never reach them: Claude Code with
  `--bare`, and Codex (`exec --json`) with a fresh `CODEX_HOME`. Runs where isolation, a file write or a Meko call fails
  are marked invalid and left out of the results.
- Scoring: project lint rules, missing tests (R08), `tsc` and Vitest, and tokens from each agent's own usage report
  (input including cache, plus output).
- Results: `bench/results/` locally and the `onecontext` schema, shown on the dashboard.

## Use it in your repository

**Before you start:** a free [Meko Cloud](https://mekodata.ai) account, and your API key exported as
`MEKO_API_KEY`.

One command (the `--allow-git=all` flag is needed only until the CLI is on the npm registry, because npm 12 refuses
packages fetched from git by default):

```bash
npx --allow-git=all github:D0ingC0des/onecontext init
```

It creates the Meko datapack, writes `CLAUDE.md`, `AGENTS.md` and a `context/` skeleton for your standards, and connects
Claude Code (`.mcp.json`) and Codex (`.codex/config.toml`). To use a datapack you already have, add `--datapack <id>`.
Each agent asks for your OK once: Claude Code to approve the server, Codex to trust the folder.

- **It never overwrites.** An existing agent file gets the Meko section appended, and a second run changes nothing
  and reuses the same datapack.
- **No key is ever committed.** Both config files only name `MEKO_API_KEY`, read from your environment.
- **`--dry-run` shows the plan first**, without creating or writing anything.

Write your standards in `context/`, then upload them:

```bash
npx --allow-git=all github:D0ingC0des/onecontext upload
```

Then open Claude Code or Codex in the repository: both read the same standards from the datapack.

## Setup (this repository)

Requirements: Node 20.18+, pnpm 12, a free Meko Cloud account, and Claude Code and/or Codex.

```bash
pnpm install
cp .env.example .env            # fill MEKO_API_KEY, MEKO_DATAPACK_ID, DATABASE_URL, ANTHROPIC_API_KEY
pnpm test && pnpm lint

# 1. Create a datapack in Meko Cloud, then upload the standards
node scripts/upload-context.mjs

# 2. Connect your agents to Meko
claude mcp add --transport http -s user meko https://mcp.mekodata.ai/mcp --header "Authorization: Bearer $MEKO_API_KEY"
codex mcp add meko --url https://mcp.mekodata.ai/mcp --bearer-token-env-var MEKO_API_KEY

# 3. Review a diff against the team memory
cd packages/review-agent && pnpm review --diff my.diff --dry
#    REVIEW_LLM=claude-cli uses Claude Code headless instead of the Anthropic API

# 4. Run the benchmark
cd packages/bench && pnpm bench --tasks T01,T02 --modes baseline,meko --agents claude,codex
```

## License

MIT
