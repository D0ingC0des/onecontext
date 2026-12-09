// Imports bench/results/runs.jsonl into Supabase, skipping runs already there (matched by run_id).
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import postgres from 'postgres';
import { saveRun, type RunRecord } from './db.js';
import type { Violation } from './score.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
const file = join(resolve(import.meta.dirname, '../../..'), 'bench', 'results', 'runs.jsonl');
const rows = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as RunRecord & { violations: Violation[] });

const sql = postgres(url, { prepare: false, max: 1 });
const existing = new Set((await sql<{ id: string }[]>`select meko_conversation_id as id from onecontext.bench_runs where meko_conversation_id is not null`).map((r) => r.id));
await sql.end();

let added = 0;
for (const { violations, ...rec } of rows) {
  if (existing.has(rec.run_id)) continue;
  await saveRun(url, rec, violations);
  added++;
}
console.log(`imported ${added} run(s), skipped ${rows.length - added}`);
