// Vercel serverless function: aggregates bench results server-side so the DB credential never reaches the browser.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import postgres from 'postgres';

let sql: ReturnType<typeof postgres> | null = null;
const db = (): ReturnType<typeof postgres> => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  sql ??= postgres(url, { prepare: false, max: 1 });
  return sql;
};

async function sequential<T>(fns: (() => PromiseLike<T>)[]): Promise<T[]> {
  const out: T[] = [];
  for (const f of fns) out.push(await f());
  return out;
}

export default async function handler(_req: VercelRequest, res: VercelResponse): Promise<void> {
  try {
    const s = db();
    // Sequential on purpose: pipelining several queries on one connection hangs behind Supabase's transaction pooler.
    const [byMode, byTask, byRule, runs] = await sequential([
      () => s`select mode, agent, runs::int, avg_tokens::int, avg_violations::float, pct_tests_passed::float from onecontext.v_bench_summary order by agent, mode`,
      () => s`select r.task_id, t.title, r.mode, round(avg(r.total_tokens))::int as avg_tokens, count(*)::int as runs
        from onecontext.bench_runs r join onecontext.bench_tasks t on t.id = r.task_id
        where r.finished_at is not null group by r.task_id, t.title, r.mode order by r.task_id, r.mode`,
      () => s`select v.rule_id, r.mode, count(*)::int as violations
        from onecontext.rule_violations v join onecontext.bench_runs r on r.id = v.run_id
        group by v.rule_id, r.mode order by v.rule_id, r.mode`,
      () => s`select r.task_id, r.mode, r.agent, r.total_tokens, r.tests_passed, r.finished_at,
               (select count(*)::int from onecontext.rule_violations v where v.run_id = r.id) as violations
        from onecontext.bench_runs r where r.finished_at is not null order by r.finished_at desc limit 200`,
    ]);
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    res.status(200).json({ byMode, byTask, byRule, runs });
  } catch (e) {
    console.error(e);
    res.status(500).json({ code: 'INTERNAL', message: 'could not load bench results' });
  }
}
