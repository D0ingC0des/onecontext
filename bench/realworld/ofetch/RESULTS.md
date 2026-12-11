# Real-world check on ofetch: first runs (2026-12-11) — NOT VALID YET

5 runs (Claude Code, claude-sonnet-5-5, 1 run per mode, plus 1 rerun). Raw data: `results/runs.jsonl`, patches in `results/patches/`.

| Run | Tokens | Cost | Hidden checks | Own suite |
|---|---|---|---|---|
| T1 baseline | 1,233,612 | $0.63 | 1/2 (class, no `code`) | fail |
| T1 meko | 1,164,531 | $0.58 | 0/2 (no file changed; trace not captured) | pass |
| T1 meko (rerun, trace on) | 1,619,818 | $0.73 | 2/2 (`context_search` 1×, `memory_add` 1×) | pass |
| T2 baseline | 921,859 | $0.53 | 5/5 | pass |
| T2 meko | 1,534,353 | $0.74 | 5/5 | pass |

## Why these numbers are not used anywhere
1. **Contaminated environment.** The rerun's trace shows a `Skill` call, and its final message mentions the operator's
   "central memory": the headless agent loaded the operator's personal skills and memory despite `--setting-sources project`.
   This inflates tokens in both modes and adds instructions that are not the repository's.
2. **T2 does not discriminate:** without Meko the agent also retried only idempotent methods (general HTTP knowledge).
3. **n = 1 per mode**, and the first T1 meko run produced no change for an unknown reason.

## What this means for the T04 pilot on the dashboard
The T04 pilot (−56%) was recorded with the same runner settings, so it may carry the same contamination in both modes.
On the dashboard its runs are labelled **pilot**. They are not presented as an isolated measurement until T04 is re-run
in isolated mode.

## Why 5 runs and not 4
The first T1-with-Meko run changed no file, and the runner did not record why. T1 with Meko was run again with the trace on;
that rerun is what revealed the contamination.

## Next
Isolate the agent from the operator's user config (skills and memory) and confirm in the trace (no `Skill`, no user memory),
then repeat with the new T2 (F05, hook order: proposed by Muse, checked absent from ofetch's code, and the hidden check verified
to fail on pristine ofetch and to pass a correct implementation). Each run now also records the exact prompt, the check's
sha256, its order within the task (the modes alternate), the skills available at start and the token source.
