// Uploads context/**/*.md to the Meko datapack knowledge base (idempotent by SHA-256).
// Usage: MEKO_API_KEY=... MEKO_DATAPACK_ID=... node scripts/upload-context.mjs
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const API = process.env.MEKO_API_URL ?? 'https://api.mekodata.ai/api/v1';
const KEY = process.env.MEKO_API_KEY;
const DP = process.env.MEKO_DATAPACK_ID;
if (!KEY || !DP) throw new Error('MEKO_API_KEY and MEKO_DATAPACK_ID are required');
const headers = { Authorization: `Bearer ${KEY}`, 'User-Agent': 'onecontext/0.1', 'Content-Type': 'application/json' };

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : p.endsWith('.md') ? [p] : [];
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const file of walk('context')) {
  const bytes = readFileSync(file);
  const body = { filename: basename(file), size: bytes.length, content_hash: createHash('sha256').update(bytes).digest('hex'), client: 'onecontext-script' };
  const res = await fetch(`${API}/datapacks/${DP}/knowledge-bases/upload-url`, { method: 'POST', headers, body: JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) { console.error(`✗ ${file}: ${res.status} ${JSON.stringify(json)}`); continue; }
  const d = json.data ?? json;
  if (d.already_uploaded || !d.url) { console.log(`= ${file} (already uploaded)`); continue; }
  const form = new FormData();
  for (const [k, v] of Object.entries(d.fields ?? {})) form.append(k, v);
  form.append('file', new Blob([bytes], { type: 'text/markdown' }), body.filename);
  const up = await fetch(d.url, { method: 'POST', body: form });
  console.log(`${up.ok ? '✓' : '✗'} ${file} -> S3 ${up.status} key=${d.key ?? '?'}`);
  await sleep(1100); // stay under 60 req/min
}
