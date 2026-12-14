// Vercel serverless function: aggregates bench results server-side so the DB credential never reaches the browser.
// Rate limiting happens before this code runs, in the Vercel Firewall (see docs/dashboard.md).
import type { VercelRequest, VercelResponse } from '@vercel/node';
import postgres from 'postgres';
import { errorLabel, refuse } from './_guard.js';
import { loadSummary } from './_queries.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const started = Date.now();
  // Route, status, time and error code only: no IP, query string, key or data.
  const send = (status: number, body: unknown, error?: string): void => {
    console.log(JSON.stringify({ route: '/api/summary', status, ms: Date.now() - started, ...(error ? { error } : {}) }));
    res.status(status).json(body);
  };
  const fail = (status: number, code: string, message: string, error = code): void => {
    res.setHeader('Cache-Control', 'no-store');
    send(status, { code, message }, error);
  };

  const refusal = refuse(req.method, req.url);
  if (refusal) {
    if (refusal.status === 405) res.setHeader('Allow', 'GET, HEAD');
    return fail(refusal.status, refusal.code, refusal.message);
  }
  const url = process.env.DATABASE_URL;
  if (!url) return fail(500, 'INTERNAL', 'could not load bench results', 'DATABASE_URL_MISSING');

  // One connection per request: concurrent requests sharing a single module-level connection queued behind each other.
  const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 10, idle_timeout: 5 });
  try {
    const data = await loadSummary(sql);
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=86400');
    send(200, data);
  } catch (e) {
    fail(500, 'INTERNAL', 'could not load bench results', errorLabel(e));
  } finally {
    await sql.end({ timeout: 2 });
  }
}
