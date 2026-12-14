# OneRecall

**One project memory for every coding agent, built on [Meko](https://mekodata.ai).**

Teams now run several coding agents at once. Each one starts from zero. The team's standards get copied into separate rules files
(`CLAUDE.md`, `AGENTS.md`, …) that drift apart, and a decision made in one session is lost to the next.

OneRecall keeps the team's standards, architecture decisions and learnings in **one Meko datapack**. Claude Code and Codex read from
it and write to it. A review agent checks pull requests against that same memory, and a person decides which learnings to share.

- **Results dashboard:** https://onerecall.vercel.app
- **Documentation:** [docs/](docs/README.md)
- **Demo video:** _coming in January_

Built for **ContextCon: Remember Everything**, theme 1, *One Memory, Every Coding Agent*.

## Does it work?

On [ofetch](https://github.com/unjs/ofetch), a real open-source library, agents got tasks whose prompts left out the team's
conventions. Hidden checks then tested whether the code followed them.

| | Without Meko | With Meko |
|---|---|---|
| **Team rules followed** (Sonnet 5.5, Haiku 5.5 and Codex) | 3 of 15 checks | **15 of 15** |
| **Cost per task** (Claude) | Lower | About 1.4× to 2.5× higher |

These are first results, not a statistic: two tasks, one run per task, mode and model. Memory costs more per task. What it buys is
following rules that no agent can guess. The full benchmark (10 tasks × 2 modes × 2 agents) runs in January.
See the [method and limits](docs/benchmark.md) and the [full results](bench/realworld/ofetch/RESULTS.md).

## Use it in your repository

You need Node 20.18.1 or later, a free [Meko Cloud](https://mekodata.ai) account and its API key exported as `MEKO_API_KEY`.

```bash
npx --allow-git=all github:D0ingC0des/onerecall init
```

It creates the Meko datapack, writes `CLAUDE.md`, `AGENTS.md` and a `context/` folder for your standards, and connects Claude Code
(`.mcp.json`) and Codex (`.codex/config.toml`).

Write your standards in `context/`, then upload them:

```bash
npx --allow-git=all github:D0ingC0des/onerecall upload
```

Open Claude Code or Codex in the repository. Claude Code asks once to approve the server, and Codex asks once to trust the folder.

- **Your text is never overwritten.** Existing agent files get one section appended. A second run changes nothing.
- **Your key is never written to a file.** The config only names `MEKO_API_KEY`.
- **`--dry-run` shows the plan first.** `--datapack <id>` uses a datapack you already have.

`--allow-git=all` is needed only until the CLI is on npm. Step by step: [Getting started](docs/getting-started.md).

## How it works

1. **One memory.** Standards live in `context/` and are uploaded to the datapack. The agent files hold no rules, only instructions
   to search the datapack first.
2. **Every agent reads it.** Before editing, the agent asks one short question per topic and applies the rules it gets back.
3. **Every agent writes to it.** Decisions and corrections are saved, so the next agent can find them.
4. **Reviews cite it.** The review agent comments with the rule, file, line, problem and source.
5. **A person decides.** A 👍 on a review marks its problems for saving as learnings. Someone promotes them or keeps them private.

## One file per agent, or one shared memory?

| | A rules file per agent | OneRecall |
|---|---|---|
| **Where standards live** | A copy in each agent's file | Once, in the datapack |
| **Keeping agents in sync** | Repeat each change in every file | Every agent reads the same source |
| **A decision made in one session** | Lost unless someone writes it down | Saved, and found by the next agent |
| **A human correction** | Fixed in that chat only | Saved as a memory |
| **What gets loaded** | The whole file, on every task | What the search returns for the task |
| **Code review** | Needs its own copy of the rules | Cites the same memory |

## How Meko is used

| Feature | What for |
|---|---|
| **Datapack** | One workspace for standards, decisions and history |
| **Knowledge base** | Style guide, conventions, ADRs and a generated FAQ |
| **`context_search`** | One call across documents, memories and conversations |
| **Memories and learnings** | Decisions and corrections, shared after a person approves |
| **Conversations and token tracking** | Each session can be traced, with its cost |
| **Artifacts** | Each review report, stored whole |
| **Self-learning** | Finding weak searches and proving a fix: one went from 0.738 to 0.843 |

Limits, endpoints and traps: [Meko integration](docs/meko.md).

## What is in this repository

```
packages/cli           init and upload, the part you use in your own repository
packages/meko-client   typed Meko client with rate limit and quota guard
packages/review-agent  pull request review and learnings
packages/bench         benchmark runner, with and without Meko
apps/taskapi           demo API that the benchmark tasks change
apps/dashboard         public results page
context/               TaskAPI's standards, uploaded to the datapack
bench/                 tasks, hidden checks and the code agents wrote
docs/                  documentation
```

## Work on this repository

```bash
pnpm install
pnpm lint
pnpm test
```

No keys are needed for that. [Development](docs/development.md) covers environment variables, the database and CI.

## License

[MIT](LICENSE). Built by [InovaTech Web IA](https://inovatechwebia.com.br). Not affiliated with Meko or YugabyteDB.
