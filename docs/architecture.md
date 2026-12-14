# Architecture

RuleRecall has one source of truth, a Meko datapack. Everything else writes to it, reads from it or measures it.

```mermaid
flowchart LR
  subgraph Repo[Your repository]
    ctx["context/ rules and ADRs"]
    files["CLAUDE.md and AGENTS.md"]
  end
  subgraph Meko[Meko datapack]
    kb[Knowledge base]
    mem[Memories]
    conv[Conversations]
  end
  agents["Claude Code and Codex"]
  review[Review agent]
  learn[Learnings CLI]
  ctx -->|upload| kb
  files -->|protocol| agents
  kb -->|context_search| agents
  mem -->|context_search, knowledgebase_search| agents
  agents -->|memory_add| mem
  agents --> conv
  kb --> review
  mem --> review
  review -->|comment with a thumbs up| learn
  learn -->|a person promotes| mem
```

## Parts

| Path | Role | Depends on |
|---|---|---|
| `packages/cli` | `init` and `upload`. The only part you need for your own repository | Meko |
| `packages/meko-client` | Typed MCP and REST client with rate limit, retry and quota guard | Meko |
| `packages/review-agent` | Pull request review and the learnings CLI | meko-client, Anthropic API, `gh` |
| `packages/bench` | Runs agents with and without Meko and scores the result | Claude Code, Codex, Postgres |
| `apps/taskapi` | Demo API that the benchmark tasks change | Postgres, optional |
| `apps/dashboard` | Public results page | Postgres |
| `context/` | TaskAPI's own standards, uploaded to the datapack | |
| `bench/` | Tasks, baseline notes, hidden checks, saved patches | |
| `supabase/migrations` | Database schema | |
| `scripts/upload-context.mjs` | Runs the CLI's upload code for this repository | `packages/cli` |

## Main flows

### An agent does a task

1. The agent reads the protocol in `CLAUDE.md` or `AGENTS.md`. The file holds no rules.
2. It opens a conversation and searches the datapack, one question per topic.
3. It applies the rules that come back and edits the code.
4. It saves new decisions and corrections, so the next agent can find them.

### A pull request is reviewed

The review agent builds one question from the diff and asks it with both Meko searches, sends the rules it finds and the diff to Claude, and posts one comment. See
[Review agent](review-agent.md).

### Results reach the dashboard

A benchmark run writes a local record and a row in Postgres. The dashboard reads Postgres on the server and ships a prebuilt
snapshot. Shared memories reach it through a file that a scheduled job commits. See [Dashboard](dashboard.md).

## Design choices

- **No rules in the agent files.** Copies drift; a pointer does not.
- **A person decides what becomes shared knowledge.** Agents save memories, people promote them.
- **The CLI has no dependencies,** so there is little to install or audit.
- **MCP first, REST where this project found no MCP route that fits:** file upload with hashes, listing documents and promoting learnings.
- **Postgres is separate from the memory.** It holds the demo data and the benchmark numbers, never the team's rules.

## Security

- Keys live in environment variables and GitHub secrets. Generated files only name the variable.
- The browser never receives a database credential: the dashboard queries from a server function.
- Row level security is enabled on the tables, and Supabase's `anon` and `authenticated` roles have no access to the schema.
- The public memory timeline keeps the agent, text, time and state. It leaves out user names, emails and ids.
- The benchmark writes the Meko key to a temporary config file for Claude Code and deletes it when the run ends.
