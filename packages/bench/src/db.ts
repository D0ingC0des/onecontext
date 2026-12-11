// Writes one bench run and its violations to Supabase (schema onecontext, role onecontext_app).
import postgres from 'postgres';
import type { Violation } from './score.js';

export interface RunRecord {
  run_id: string;
  task_id: string;
  title: string;
  spec: string;
  rules: string[];
  agent: string;
  mode: string;
  rep: number;
  started_at: string;
  finished_at: string;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  /** Null when the agent does not report a cost (Codex). */
  cost_usd?: number | null;
  model?: string | null;
  cache_read_tokens?: number | null;
  tests_passed: boolean;
  files_changed: number;
  /** Traceability (2026-12-11). Absent on runs recorded before isolation. */
  isolated?: boolean;
  meko_searches?: number;
  tool_calls?: Record<string, number>;
  mcp_status?: string;
  patch_path?: string;
  /** Hidden team-rule checks (real-world tasks only). */
  rules_checked?: number | null;
  rules_passed?: number | null;
}

export async function saveRun(databaseUrl: string, rec: RunRecord, violations: Violation[]): Promise<void> {
  const sql = postgres(databaseUrl, { prepare: false, max: 1 });
  try {
    await sql.begin(async (tx) => {
      await tx`insert into onecontext.bench_tasks (id, title, spec_md, rules_exercised)
               values (${rec.task_id}, ${rec.title}, ${rec.spec}, ${rec.rules})
               on conflict (id) do update set title = excluded.title, spec_md = excluded.spec_md, rules_exercised = excluded.rules_exercised`;
      const [run] = await tx<{ id: string }[]>`
        insert into onecontext.bench_runs (task_id, mode, agent, started_at, finished_at, input_tokens, output_tokens, total_tokens, cost_usd, prompts_count, rework_rounds, tests_passed, meko_conversation_id, isolated, meko_searches, tool_calls, mcp_status, patch_path, model, cache_read_tokens, rules_checked, rules_passed)
        values (${rec.task_id}, ${rec.mode}, ${rec.agent}, ${rec.started_at}, ${rec.finished_at},
                ${rec.input_tokens}, ${rec.output_tokens}, ${rec.total_tokens}, ${rec.cost_usd ?? null}, 1, 0, ${rec.tests_passed}, ${rec.run_id},
                ${rec.isolated ?? null}, ${rec.meko_searches ?? null}, ${rec.tool_calls ? sql.json(rec.tool_calls) : null}, ${rec.mcp_status ?? null}, ${rec.patch_path ?? null}, ${rec.model ?? null}, ${rec.cache_read_tokens ?? null}, ${rec.rules_checked ?? null}, ${rec.rules_passed ?? null})
        returning id`;
      if (!run) throw new Error('bench_runs insert returned no row');
      for (const v of violations) {
        await tx`insert into onecontext.rule_violations (run_id, rule_id, source, file, line, detail)
                 values (${run.id}, ${v.rule_id}, ${v.source}, ${v.file}, ${v.line}, ${v.detail.slice(0, 500)})`;
      }
    });
  } finally {
    await sql.end();
  }
}
