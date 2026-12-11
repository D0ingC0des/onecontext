-- Traceability per run (2026-12-11). Null on runs recorded before isolation (the T04 pilot).
-- isolated: Claude Code ran with --bare, so no operator config (global CLAUDE.md, skills) reached the agent.
alter table onecontext.bench_runs
  add column if not exists isolated boolean,
  add column if not exists meko_searches integer,
  add column if not exists tool_calls jsonb,
  add column if not exists mcp_status text,
  add column if not exists patch_path text;
