-- Real cost per run as reported by the agent (Claude Code: total_cost_usd). Null when the agent does not report it.
alter table onecontext.bench_runs add column if not exists cost_usd numeric(10, 4);
