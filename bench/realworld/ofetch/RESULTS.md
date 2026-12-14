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

## Codex (isolated `CODEX_HOME`, native Windows sandbox unelevated)

| Task | Without Meko | With Meko |
|---|---|---|
| ofetch T1 (rules) | 1/2 | **2/2** (1 Meko search) |
| ofetch T2 (rules) | 0/3 | **3/3** (1 Meko search), but its own suite and `tsc` failed |
| T04 run 1 | 0 violations, tests fail | 0 violations, tests pass |
| T04 run 2 | 0 violations, tests fail | 0 violations, tests fail |

Same pattern as Claude on ofetch: **5/5 with Meko, 1/5 without**. Codex broke tests more often than Claude, in both modes.
Codex runs on the ChatGPT subscription, reports no dollar cost, and counts cached input in its tokens, so its token figures are
not comparable with Claude's.

**An earlier set of 4 Codex runs was discarded:** on Windows, Codex's `workspace-write` sandbox is read-only unless the native
sandbox runs `unelevated`. The agent found the right rule in Meko but could not write, and every patch was empty. Those runs are
in `../../results/invalid-codex-readonly.jsonl` and an empty patch now invalidates any run.

## T3 (boolean query values): discarded, to be re-run

The first prompt said "serialized in a compact, URL-friendly way", which points to `1`/`0`. Every agent passed 2/2 in both modes
(Sonnet, Haiku, Codex), so the task measured the prompt, not the memory. The prompt is now neutral and T3 runs again in January.
The 6 runs are in `results/invalid-t3-prompt-leak.jsonl`.

## What this shows, and what it does not

- **Meko's value is following rules the agent cannot guess**: on ofetch, 10/10 against 2/10 for Claude (Sonnet and Haiku) and
  5/5 against 1/5 for Codex.
- **It costs more per task, not less**: about 1.4× to 2.8× here. The protocol adds turns, and each Meko result is re-read from the
  prompt cache on every later turn. The dashboard therefore leads with rules followed, shows cost next to it, and counts fresh
  tokens (cache reads, billed at ~10%, are kept apart).
- **Haiku is in the measurement** so the result is not tied to one model. Same pattern: without Meko it misses the team rules; with
  Meko it finds and applies them. It is about 8× cheaper than Sonnet, so its runs are cheap evidence, but cost, tokens and quality
  on the dashboard use Sonnet, the bench's primary model. Rules followed add up all three: 15/15 against 3/15.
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
- T3 with the neutral prompt, on all three agents.
- The January run: 10 tasks × 2 modes × 2 agents, repeated, with the same checks.
