-- Real-world (ofetch) tasks on the dashboard, scored by hidden team-rule checks (applied 2026-12-11).
alter table onecontext.bench_tasks add column if not exists repo text;
alter table onecontext.bench_runs add column if not exists rules_checked int, add column if not exists rules_passed int;
comment on column onecontext.bench_runs.rules_checked is 'Hidden team-rule checks run on the agent change (real-world tasks); null on taskapi tasks, scored by lint instead.';
insert into onecontext.bench_tasks (id, title, spec_md, rules_exercised, repo) values
 ('OF-T1', 'Dedicated timeout error', 'When a request exceeds `timeout`, the error users get is generic. Add a dedicated error for timeouts, exported by the library, with a test.', array['F01','F04'], 'unjs/ofetch'),
 ('OF-T2', 'Instance and call hooks together', 'When an instance created with `.create()` has default hooks and a call passes its own hooks, the call''s hooks replace the instance''s. Make both sets run, with tests.', array['F05'], 'unjs/ofetch')
on conflict (id) do nothing;
update onecontext.bench_tasks set repo = 'onecontext/taskapi' where repo is null;
grant select, insert, update (rules_checked, rules_passed) on onecontext.bench_runs to onecontext_app;
grant select on onecontext.bench_tasks to onecontext_app;
