// Vercel serverless function: aggregates bench results server-side so the DB credential never reaches the browser.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import postgres from 'postgres';
import { loadSummary } from './_queries.js';

export default async function handler(_req: VercelRequest, res: VercelResponse): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    res.status(500).json({ code: 'INTERNAL', message: 'could not load bench results' });
    return;
  }
  // One connection per request: concurrent requests sharing a single module-level connection queued behind each other.
  const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 10, idle_timeout: 5 });
  try {
    const data = await loadSummary(sql);
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=86400');
    res.status(200).json(data);
  } catch (e) {
    console.error(e);
    res.status(500).json({ code: 'INTERNAL', message: 'could not load bench results' });
  } finally {
    await sql.end({ timeout: 2 });
  }
}
