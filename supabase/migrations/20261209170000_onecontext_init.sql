-- OneContext: demo app (taskapi) + benchmark metrics.
-- Writes go through service_role only (bench runner, review Action). No anon access to base tables.

create schema if not exists onecontext;

-- ---------- demo app ----------
create table onecontext.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table onecontext.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references onecontext.projects(id),
  title text not null,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index tasks_project_id_idx on onecontext.tasks(project_id) where deleted_at is null;

create table onecontext.comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references onecontext.tasks(id),
  body text not null,
  author text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index comments_task_id_idx on onecontext.comments(task_id) where deleted_at is null;

-- ---------- benchmark metrics ----------
create table onecontext.bench_tasks (
  id text primary key,                       -- e.g. T01
  title text not null,
  spec_md text not null,
  rules_exercised text[] not null default '{}'
);

create table onecontext.bench_runs (
  id uuid primary key default gen_random_uuid(),
  task_id text not null references onecontext.bench_tasks(id),
  mode text not null check (mode in ('baseline','meko')),
  agent text not null check (agent in ('claude','codex','cursor')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  input_tokens int,
  output_tokens int,
  total_tokens int,
  prompts_count int not null default 1,
  rework_rounds int not null default 0,
  tests_passed boolean,
  meko_conversation_id text
);
create index bench_runs_task_mode_idx on onecontext.bench_runs(task_id, mode);

create table onecontext.rule_violations (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references onecontext.bench_runs(id),
  rule_id text not null,                     -- e.g. R03
  source text not null check (source in ('eslint','review-agent')),
  file text,
  line int,
  detail text
);
create index rule_violations_run_id_idx on onecontext.rule_violations(run_id);

create table onecontext.reviews (
  id uuid primary key default gen_random_uuid(),
  pr_number int not null,
  run_id uuid references onecontext.bench_runs(id),
  verdict text not null check (verdict in ('approve','request_changes')),
  memories_used jsonb not null default '[]',
  tokens int,
  created_at timestamptz not null default now()
);

create table onecontext.learnings_log (
  id uuid primary key default gen_random_uuid(),
  meko_memory_id text not null,
  text text not null,
  origin text not null check (origin in ('review','human','agent')),
  status text not null default 'pending' check (status in ('pending','promoted','private')),
  decided_by text,
  decided_at timestamptz
);

-- ---------- security ----------
alter table onecontext.projects        enable row level security;
alter table onecontext.tasks           enable row level security;
alter table onecontext.comments        enable row level security;
alter table onecontext.bench_tasks     enable row level security;
alter table onecontext.bench_runs      enable row level security;
alter table onecontext.rule_violations enable row level security;
alter table onecontext.reviews         enable row level security;
alter table onecontext.learnings_log   enable row level security;

revoke all on schema onecontext from anon, authenticated;
grant usage on schema onecontext to service_role;
grant all on all tables in schema onecontext to service_role;

-- Aggregated, non-sensitive view for the public dashboard.
create view onecontext.v_bench_summary with (security_invoker = false) as
select
  r.mode,
  r.agent,
  count(*)                                   as runs,
  round(avg(r.total_tokens))                 as avg_tokens,
  round(avg(r.prompts_count), 2)             as avg_prompts,
  round(avg(r.rework_rounds), 2)             as avg_rework,
  round(avg(coalesce(v.violations, 0)), 2)   as avg_violations,
  round(100.0 * avg(case when r.tests_passed then 1 else 0 end), 1) as pct_tests_passed
from onecontext.bench_runs r
left join (
  select run_id, count(*) as violations from onecontext.rule_violations group by run_id
) v on v.run_id = r.id
where r.finished_at is not null
group by r.mode, r.agent;

grant select on onecontext.v_bench_summary to service_role;
