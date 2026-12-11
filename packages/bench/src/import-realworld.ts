// Imports the valid real-world runs (bench/realworld/<repo>/results/runs.jsonl) into Supabase as tasks OF-T1, OF-T2...
// Invalid runs (contaminated, Meko unavailable, file writes denied) never reach the dashboard; they stay in the jsonl.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import postgres from 'postgres';
import { saveRun } from './db.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
const REPO = process.env.REALWORLD_REPO ?? 'ofetch';
const PREFIX = 'OF';
const root = resolve(import.meta.dirname, '../../..');
const rel = `bench/realworld/${REPO}/results`;

interface Rec {
  run_id: string; task_id: string; rules: string[]; agent: string; model: string; mode: string; started_at: string; finished_at: string;
  input_tokens: number; output_tokens: number; total_tokens: number; cache_read_tokens?: number; cost_usd: number | null;
  files_changed: number; suite_passed: boolean; tsc_passed: boolean; checks: { title: string; passed: boolean }[];
  mcp_status: string; tool_calls: Record<string, number>; valid: boolean; isolated: boolean;
}
const tasks = JSON.parse(readFileSync(join(root, 'bench/realworld', REPO, 'tasks.json'), 'utf8')) as { id: string; title: string; spec: string }[];
const rows = readFileSync(join(root, rel, 'runs.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Rec).filter((r) => r.valid);

const sql = postgres(url, { prepare: false, max: 1 });
const existing = new Set((await sql<{ id: string }[]>`select meko_conversation_id as id from onecontext.bench_runs where meko_conversation_id is not null`).map((r) => r.id));
await sql.end();

let added = 0;
for (const r of rows) {
  if (existing.has(r.run_id)) continue;
  const task = tasks.find((t) => t.id === r.task_id);
  const searches = ['context_search', 'memory_search', 'knowledgebase_search'].reduce((a, n) => a + (r.tool_calls[`mcp__meko__${n}`] ?? 0), 0);
  await saveRun(url, {
    run_id: r.run_id, task_id: `${PREFIX}-${r.task_id}`, title: task?.title ?? r.task_id, spec: task?.spec ?? '', rules: r.rules,
    agent: r.agent, mode: r.mode, rep: 1, started_at: r.started_at, finished_at: r.finished_at,
    input_tokens: r.input_tokens, output_tokens: r.output_tokens, total_tokens: r.total_tokens, cache_read_tokens: r.cache_read_tokens ?? null,
    cost_usd: r.cost_usd, model: r.model, tests_passed: r.suite_passed && r.tsc_passed, files_changed: r.files_changed,
    isolated: r.isolated, meko_searches: r.mode === 'meko' ? searches : undefined, tool_calls: r.tool_calls, mcp_status: r.mcp_status,
    patch_path: `${rel}/patches/${r.run_id}.patch`,
    rules_checked: r.checks.length, rules_passed: r.checks.filter((c) => c.passed).length,
  }, []);
  added++;
}
console.log(`imported ${added} valid run(s) from ${REPO}`);
