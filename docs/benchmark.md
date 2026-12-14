# Benchmark

The question: does a shared memory make agents follow rules they cannot guess, and at what cost?

## Results so far

| Hidden rule checks on ofetch | Without Meko | With Meko |
|---|---|---|
| Claude Sonnet 5.5 | 1/5 | 5/5 |
| Claude Haiku 5.5 | 1/5 | 5/5 |
| Codex | 1/5 | 5/5 |
| **Total** | **3/15** | **15/15** |

Read these with care:

- **They are few.** Two tasks, one run per task, mode and model.
- **Meko costs more.** On Claude, about 1.4 to 2.8 times per task. Codex reports no dollar cost.
- **Following the rules is not the same as working code.** In the hook task with Meko, Codex passed every rule check but the
  project's tests and type check failed. Haiku left one type error.
- **Guessable rules show no gain.** On TaskAPI's T04, both modes had zero violations.

Full tables and discarded runs are in [RESULTS.md](../bench/realworld/ofetch/RESULTS.md).

## Two suites

| | TaskAPI | ofetch |
|---|---|---|
| Code | `apps/taskapi`, in this repository | [unjs/ofetch](https://github.com/unjs/ofetch), at a fixed commit |
| Tasks | 10, in `bench/tasks.json` | 4, in `bench/realworld/ofetch/tasks.json` |
| Score | Lint rules, missing tests, `tsc`, Vitest | Hidden checks, plus the project's own tests and `tsc` |
| Without Meko | Partial notes in `bench/baseline/` | The repository as published |
| With Meko | Protocol and datapack | Protocol and datapack |

ofetch T3 and T4 are written but have no valid results yet. T3's first prompt gave the answer away, so those runs were discarded.

## What makes a run fair

- Each run starts from a fresh copy of the code.
- On TaskAPI, `context/` and `bench/` are removed in both modes, so the agent cannot read the rules from disk.
- Both modes get the same task text. On ofetch, it does not mention the hidden conventions.
- Hidden checks are copied in only after the agent finishes, and their hash is recorded.
- ofetch alternates which mode runs first.
- Agents run isolated from the operator's own setup: Claude Code with `--bare`, Codex with a clean `CODEX_HOME`.
- Memories written during a run are deleted at the end of it.

## When a run is thrown out

- The agent changed nothing, in either suite.
- With Claude Code: a personal skill or memory reached the agent, a file edit was denied or a Meko call failed.
- With Codex on ofetch: a Meko call failed, or a run with Meko never called it.

Codex runs on TaskAPI are only checked for an empty patch.

Invalid runs stay in local files and never reach the dashboard.

## Run it

> Runs call paid APIs and use Meko's lifetime quota. Start with one task.

You need Claude Code and, for Codex, a logged-in Codex CLI. The runners currently expect **Windows with Claude Code and pnpm
installed through npm**, because they look for those programs under `%APPDATA%`. They need a small change to run on macOS or Linux.

From `packages/bench`:

```bash
pnpm bench --tasks T04 --modes baseline,meko --agents claude --repeat 1
pnpm realworld --tasks T1,T2 --modes baseline,meko --agent claude
pnpm import:realworld        # ofetch results to the database
pnpm import                  # TaskAPI results that were only saved locally
```

`bench` takes `--agents` with a list. `realworld` takes `--agent` with one value.

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Required in isolated mode for Claude, and for every `realworld` run |
| `MEKO_API_KEY` | Required for runs with Meko |
| `MEKO_DATAPACK_ID` | TaskAPI datapack. Defaults to this project's |
| `DATABASE_URL` | Saves TaskAPI runs to Postgres. Required by the import commands |
| `BENCH_CLAUDE_MODEL` | Default `claude-sonnet-5-5` |
| `BENCH_TMP` | Where copies are made. Default `E:\tmp\oc-bench` on Windows and `/tmp/oc-bench` elsewhere |
| `BENCH_ISOLATED=0` | Turns isolation off. Claude and `realworld` runs are then marked invalid |
| `REALWORLD_SOURCE` | Another clone URL or path for ofetch |
| `REALWORLD_REPO` | Folder that `import:realworld` reads. Default `ofetch` |

TaskAPI runs start from your local `main`, so merge changes before measuring them.

## Tokens and cost

- For Claude, the token figure is new input, cache writes and output. Reads from the prompt cache are stored apart, because they
  cost about a tenth.
- Cost is the amount Claude Code reports.
- Codex includes cached input in its figure. Compare modes within one agent, not one agent with another.

## Add a task

1. Choose a convention that is a real team choice and that the code does not already reveal.
2. Write a prompt that asks for the capability and never hints at the form.
3. For ofetch, write the hidden check and try it on three versions: the original must fail, a correct one must pass, and the most
   likely shortcut must fail.
4. Add the rule to the suite's context and upload it.
5. Do one run per mode before paying for more.
