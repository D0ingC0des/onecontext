# Benchmark results: isolated runs (2026-12-11)

Claude Code in isolated mode (`--bare`: no personal config, skills or memory reach the agent), 1 run per task and mode,
on two models. Raw data: `results/runs.jsonl` (ofetch) and `../../results/runs.jsonl` (T04). Every valid run's patch is in
`results/patches/` and is linked from the dashboard.

## ofetch (a real open-source repository): hidden team-rule checks

The team's conventions (F01–F05) live only in the Meko datapack. After the agent finishes, hidden checks test whether the change
follows them. "Without Meko" has no access to the rules; "with Meko" has the datapack and the protocol in `CLAUDE.md`.

| Model | Task | Without Meko | With Meko | Cost without | Cost with |
|---|---|---|---|---|---|
| Sonnet 5.5 | T1 timeout error (F01, F04) | 1/2 | **2/2** | $0.052 | $0.071 |
| Sonnet 5.5 | T2 hook order (F05) | 0/3 | **3/3** | $0.032 | $0.079 |
| Haiku 5.5 | T1 timeout error | 1/2 | **2/2** | $0.007 | $0.019 |
| Haiku 5.5 | T2 hook order | 0/3 | **3/3** | $0.011 | $0.022 |
| **Total** | | **2/10** | **10/10** | | |

The project's own test suite passed in every run. Haiku's T2 with Meko left a type error (`tsc` failed) while passing every rule check.

## T04 (taskapi, scored by lint): quality equal, cost higher

| Model | Without Meko | With Meko |
|---|---|---|
| Sonnet 5.5 | 0 violations, $0.085 | 0 violations, $0.177 |
| Haiku 5.5 | 0 violations, $0.008 | 0 violations, $0.015 |

T04's rules are close to what a careful agent does anyway, so both modes pass. Meko adds the search and the protocol turns.

## Codex on T04 (isolated `CODEX_HOME`, 2 runs per mode)

| Run | Without Meko | With Meko |
|---|---|---|
| 1 | 0 violations, 55,918 tokens | 0 violations, 267,480 tokens (1 Meko search) |
| 2 | 0 violations, 41,318 tokens | 0 violations, 156,298 tokens (1 Meko search) |

Same picture as Claude on T04: quality equal, more tokens with Meko. Codex runs on the ChatGPT subscription, so it reports no
dollar cost, and its token count includes cached input. Each "with Meko" run called `conversation_create` and `context_search`
without errors; the "without Meko" runs made no Meko call (checked in the session logs). Codex on ofetch is not run yet: the
real-world runner drives Claude Code only.

## What this shows, and what it does not

- **Meko's value is following rules the agent cannot guess**: 10/10 against 2/10 on ofetch, on both models.
- **It costs more per task, not less**: about 1.4× to 2.5× here. The protocol adds turns, and each Meko result is re-read from the
  prompt cache on every later turn. The dashboard therefore leads with rules followed, shows cost next to it, and counts fresh
  tokens (cache reads, billed at ~10%, are kept apart).
- **Haiku is in the measurement** so the result is not tied to one model. Same pattern: without Meko it misses the team rules; with
  Meko it finds and applies them. It is about 8× cheaper than Sonnet, so its runs are cheap evidence, but the headline uses Sonnet,
  the bench's primary model.
- **n = 1 per task, mode and model.** This is evidence, not a statistic. The full run (10 tasks × 2 modes × 2 agents) is in January.
- Memories written by one run (`memory_add`) are visible to later runs in the same datapack. The rules themselves were already in
  the knowledge base, so this does not hand a later run anything new, but runs are not fully independent.

## Why earlier numbers were discarded

1. **Morning runs (contaminated):** the headless agent loaded the operator's global `CLAUDE.md`, skills and memory despite
   `--setting-sources project`. Fixed with `--bare`. This also affected the T04 pilot (−56% tokens), still shown as *pilot*.
2. **First isolated runs (edits denied):** on Windows, `os.tmpdir()` returned an 8.3 short path (`USURIO~2`), and Claude Code refuses
   writes to that pattern without manual approval. Every edit by absolute path was denied and patches came out empty. Clones now
   live in `BENCH_TMP`, and a denied file write marks the run invalid. Those runs are kept in `results/invalid-short-path.jsonl`.
3. **Meko unavailable:** Meko answers HTTP 500 to `conversation_create` without a `title`. Sonnet omitted it, got the error and
   worked without Meko. Those runs are marked invalid (a failed Meko call now invalidates a run), and the protocol asks for the title.

## Next
- Codex on ofetch (the real-world runner needs a Codex path).
- The January run: 10 tasks × 2 modes × 2 agents, repeated, with the same checks.
