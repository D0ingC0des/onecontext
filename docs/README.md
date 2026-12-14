# OneRecall documentation

New here? Start with the [project README](../README.md), then read in this order.

| Document | What it answers |
|---|---|
| [Getting started](getting-started.md) | How do I connect my own repository? |
| [CLI reference](cli.md) | What do `init` and `upload` do, file by file? |
| [Writing standards](writing-standards.md) | How do I write rules that agents actually find? |
| [Architecture](architecture.md) | What are the parts, and how does data move between them? |
| [Meko integration](meko.md) | Which Meko features are used, with which limits and traps? |
| [Review agent and learnings](review-agent.md) | How are pull requests checked, and how does a fix become team knowledge? |
| [Benchmark](benchmark.md) | How is the effect measured, and how do I run it? |
| [TaskAPI](taskapi.md) | What is the demo API, and which rules does it follow? |
| [Dashboard](dashboard.md) | How does the public results page work? |
| [Development](development.md) | Setup, environment variables, database, CI and releases |
| [Troubleshooting](troubleshooting.md) | It does not work. What now? |

Results live next to their data: [ofetch results](../bench/realworld/ofetch/RESULTS.md) and
[ofetch tasks](../bench/realworld/ofetch/TASKS.md).

## Words used here

| Term | Meaning |
|---|---|
| **Datapack** | An isolated Meko workspace with its own knowledge base, memories and conversations |
| **Knowledge base** | Documents uploaded to the datapack: style guide, decisions, checklists |
| **Memory** | A short fact an agent or a person saved with `memory_add` |
| **Learning** | A memory waiting for a person to share it or keep it private |
| **ADR** | Architecture decision record: one file per decision, in `context/adr/` |
| **Protocol** | The short instructions in `CLAUDE.md` and `AGENTS.md` that tell an agent how to use the datapack |
| **Baseline** | A benchmark run without Meko |

## The earlier name

The project was called OneContext until 14 December 2026. These identifiers keep the old name because stored data depends on them:

- the Postgres schema `onecontext` and its role `onecontext_app`;
- the Meko datapacks `onecontext-taskapi` and `onecontext-ofetch-realworld`;
- the agent ids ending in `:onecontext`, since Meko files memories under the exact id;
- the hidden marker in review comments, used to find earlier reviews.
