// Uploads context/**/*.md to the Meko datapack knowledge base (idempotent by SHA-256), then prunes old versions:
// Meko stores a changed file as a NEW document, so without pruning the search returns every past version.
// Usage: MEKO_API_KEY=... MEKO_DATAPACK_ID=... node scripts/upload-context.mjs
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { existsSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { faqFromStyleGuide } from '../packages/cli/src/faq.mjs';

const API = process.env.MEKO_API_URL ?? 'https://api.mekodata.ai/api/v1';
const KEY = process.env.MEKO_API_KEY;
const DP = process.env.MEKO_DATAPACK_ID;
if (!KEY || !DP) throw new Error('MEKO_API_KEY and MEKO_DATAPACK_ID are required');
const headers = { Authorization: `Bearer ${KEY}`, 'User-Agent': 'onecontext/0.1', 'Content-Type': 'application/json' };

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : p.endsWith('.md') ? [p] : [];
});

// context/FAQ.md is generated from the guide's Question column, so it never drifts from the rules.
const guidePath = join('context', 'STYLE_GUIDE.md');
const faq = existsSync(guidePath) ? faqFromStyleGuide(readFileSync(guidePath, 'utf8')) : null;
if (faq) { writeFileSync(join('context', 'FAQ.md'), faq); console.log('• context/FAQ.md generated from STYLE_GUIDE.md'); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const current = new Map(); // filename -> sha256 of the local file
for (const file of walk('context')) {
  const bytes = readFileSync(file);
  const body = { filename: basename(file), size: bytes.length, content_hash: createHash('sha256').update(bytes).digest('hex'), client: 'onecontext-script' };
  current.set(body.filename, body.content_hash);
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

// Prune: for each local file, delete the datapack's documents with the same name but another hash. document_name is
// "<user>/<datapack>/<sha256>/<filename>". Only when the current version is already listed, so a file is never left with none.
async function listDocuments() {
  const all = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`${API}/datapacks/${DP}/knowledge-bases/documents?page=${page}&page_size=50`, { headers });
    if (!res.ok) throw new Error(`list documents: ${res.status}`);
    const d = (await res.json()).data;
    all.push(...d.items);
    if (!d.has_more) return all;
  }
}

let docs = await listDocuments();
for (let i = 0; i < 10 && [...current].some(([f, h]) => !docs.some((x) => x.document_name.endsWith(`/${h}/${f}`))); i++) {
  await sleep(3000); // a new upload takes a few seconds to be listed
  docs = await listDocuments();
}
for (const [filename, hash] of current) {
  const versions = docs.filter((x) => x.document_name.split('/').pop() === filename);
  if (!versions.some((x) => x.document_name.endsWith(`/${hash}/${filename}`))) { console.log(`! ${filename}: current version not listed yet, old ones kept`); continue; }
  for (const old of versions.filter((x) => !x.document_name.endsWith(`/${hash}/${filename}`))) {
    const res = await fetch(`${API}/datapacks/${DP}/knowledge-bases/documents/${old.id}`, { method: 'DELETE', headers });
    console.log(`${res.ok ? '-' : '✗'} ${filename}: old version ${old.id} ${res.ok ? 'deleted' : res.status}`);
    await sleep(1100);
  }
}
