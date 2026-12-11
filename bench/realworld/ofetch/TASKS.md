# Real-world check on unjs/ofetch (Pi /todos #193)

Repository: https://github.com/unjs/ofetch at commit `1dbc37fd1ceab832fc7c90cad81b1091c95ba563`.
Datapack: `onecontext-ofetch-realworld` (`f435269e-2a8a-4b8d-af8c-86552afcb943`), loaded with `context/` only.
Runs: 2 tasks × with/without Meko × Claude Code, each in a fresh clone. The 2 internet tests are excluded (`-t` filter).
Tasks and conventions proposed by Muse (11/12); adjusted after checking the code (`retry` already exists).

## T1: dedicated timeout error
**Prompt:** "When a request exceeds `timeout`, the error users get is generic. Add a dedicated error for timeouts,
exported by the library, with a test."
**Convention measured (F01, F04):** a class extending `FetchError`, with `code === "TIMEOUT"`, exported from `src/index.ts`.
**Without memory, likely:** a flag or message check, or a plain `Error`.

## T2 (replaced 11/12, see below): retry must not duplicate side effects
**Prompt:** "A user set `retry: 3` on a request and the server applied it three times. Make retry safe, with tests."
**Convention measured (F02):** with `retry: 2`, GET and PUT are retried on 500, POST and PATCH are not.
**Without memory, likely:** reuse `isPayloadMethod()`, which also blocks PUT and DELETE.

## Scoring
- Convention followed (yes/no per check above), tests passing (`vitest run -t` without the 2 internet tests), `tsc`.
- Tokens from the agent's own usage report, as in the main benchmark.

## T2 (current, from 11/12): instance and call hooks together
Replaced the retry task, which did not discriminate: without memory the agent also retried only idempotent methods
(general HTTP knowledge). Proposed by Muse and checked against ofetch's code (`resolveFetchOptions` spreads options, so call
hooks replace instance hooks; nothing in `src/` or the README states an order).
**Prompt:** "When an instance created with `.create()` has default hooks and a call passes its own hooks, the call's hooks
replace the instance's. Make both sets run, with tests."
**Convention measured (F05):** call hooks first, instance hooks last, also for arrays.
**Without memory, likely:** keep replacing, or layer them the "natural" way (instance first). Both fail.

## T3 (from 11/12): boolean query values
Proposed by Muse (reserve T2-B), checked against ofetch's code: `query` goes through ufo's `withQuery`, which spells booleans out.
**Prompt (v2, neutral):** "Give first-class support to boolean values in the `query` option, with tests."
**v1 was discarded:** its "serialized in a compact, URL-friendly way" pointed every agent to `1`/`0`, so both modes passed 2/2 (11/12, 6 runs in `results/invalid-t3-prompt-leak.jsonl`).
**Convention measured (F06):** `true` → `1`, `false` → `0`, `false` never omitted.
**Without memory, likely:** keep `true`/`false`, or omit `false`. Both fail.

## T4 (from 11/12): respect Retry-After
Proposed by Muse (reserve T2-C), checked against ofetch's code: `fetch.ts` never reads `Retry-After`; the default `retryDelay` is 0.
**Prompt:** "When retrying after a 429 or 503 response, respect the server's `Retry-After` header, with tests."
**Convention measured (F07):** seconds form only, capped at 2 s; HTTP-date form ignored. Gap measured on the local server's clock.
**Scenarios:** `Retry-After: 30` → 1.5–5 s; HTTP date +30 s → under 1.5 s; `Retry-After: 1` → 0.8–1.8 s (added with Muse: an "always wait 2 s"
implementation fails it). Validated 11/12: pristine 1/3, correct 3/3, always-2-s 2/3.
**Without memory, likely:** wait the full 30 s (check times out) or parse the date and wait. Both fail.
**Fragility:** timing-based; margins are wide (1.5–5 s). If it is noisy in January, it goes back to the reserve.
