# onecontext-meko

One shared memory for every coding agent. This command connects a repository to one [Meko](https://mekodata.ai) datapack,
so Claude Code and Codex follow the same team standards, decisions and learnings.

You need Node 20.18+, a free Meko Cloud account and its API key exported as `MEKO_API_KEY`.

```bash
npx onecontext-meko init      # creates the datapack and connects the agents
npx onecontext-meko upload    # sends context/ to the datapack
```

`init` writes `CLAUDE.md`, `AGENTS.md`, `.mcp.json`, `.codex/config.toml` and a `context/` folder for your standards.
It never overwrites your text, and running it again reuses the same datapack. Your key is never written to a file.

| Option | What it does |
|---|---|
| `--datapack <id>` | Uses a datapack you already have |
| `--name <project>` | Sets the project name (default: the folder name) |
| `--dry-run` | Shows the plan without creating or writing anything |

`upload` regenerates `context/FAQ.md` from your style guide and replaces older versions of each file in the datapack.

Source, benchmark and demo: [github.com/D0ingC0des/onecontext](https://github.com/D0ingC0des/onecontext).
Not affiliated with Meko, nor with the `onecontext` and `onecontext-ai` packages.
