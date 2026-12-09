# OneContext

One project memory for every coding agent.

Teams use several coding agents at once (Claude Code, Codex, Cursor). Each one starts from zero, and the team's
standards drift between separate rules files. OneContext keeps coding standards, architecture decisions (ADRs)
and learnings in a single [Meko](https://mekodata.ai) datapack that every agent reads and writes, plus a review
agent that checks each pull request against that shared memory.

Built for **ContextCon: Remember Everything**, theme 1: *One Memory, Every Coding Agent*.

## Status
Work in progress.

## Layout
- `apps/taskapi`: demo API where features are built
- `apps/dashboard`: before vs after metrics
- `packages/meko-client`: typed Meko MCP + REST client
- `packages/review-agent`: PR review against project memory
- `packages/bench`: baseline vs Meko measurement runs
- `context/`: source of the standards and ADRs uploaded to the datapack

## How Meko is used
To be documented.

## License
MIT
