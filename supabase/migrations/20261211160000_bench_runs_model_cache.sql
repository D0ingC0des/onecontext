-- Model per run, and prompt-cache reads kept apart from fresh input (applied 2026-12-11).
alter table onecontext.bench_runs add column if not exists model text, add column if not exists cache_read_tokens bigint;
comment on column onecontext.bench_runs.cache_read_tokens is 'Input tokens served from the prompt cache (billed at ~10%). Excluded from input_tokens/total_tokens on runs where it is not null.';
grant select, insert, update (model, cache_read_tokens) on onecontext.bench_runs to onecontext_app;
