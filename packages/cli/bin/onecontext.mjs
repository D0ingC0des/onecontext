#!/usr/bin/env node
// Usage: npx --allow-git=all github:D0ingC0des/onecontext init [--datapack <id>] [--name <project>] [--dry-run]
//        npx --allow-git=all github:D0ingC0des/onecontext upload   (uploads ./context)
// MEKO_API_KEY must be set to create a datapack or to upload.
import { relative } from 'node:path';
import { apply, findDatapackId, nextSteps, plan } from '../src/init.mjs';
import { createDatapack } from '../src/meko.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const flag = (n) => { const i = rest.indexOf(`--${n}`); return i >= 0 ? rest[i + 1] : undefined; };
const fail = (msg) => { console.error(msg); process.exit(1); };
const cwd = process.cwd();

if (cmd === 'upload') {
  process.env.MEKO_DATAPACK_ID ||= findDatapackId({ cwd }) ?? '';
  if (!process.env.MEKO_DATAPACK_ID) fail('No datapack found here: run "onecontext init" first or set MEKO_DATAPACK_ID.');
  if (!process.env.MEKO_API_KEY) fail('Set MEKO_API_KEY (Meko Cloud) first.');
  // Same script the repo uses for its own datapack: one source, run from the caller's directory.
  await import('../../../scripts/upload-context.mjs');
  process.exit(0);
}
if (cmd !== 'init') {
  console.log('Usage: onecontext init [--datapack <meko-datapack-id>] [--name <project>] [--dry-run]\n       onecontext upload');
  process.exit(cmd ? 1 : 0);
}
if (rest.includes('--datapack') && (!flag('datapack') || flag('datapack').startsWith('--'))) fail('--datapack needs an id. Leave the flag out to create a new datapack.');
const dry = rest.includes('--dry-run');
const project = flag('name');
// An id already in use always wins over creating a new datapack.
let datapackId = flag('datapack') ?? findDatapackId({ cwd }) ?? process.env.MEKO_DATAPACK_ID;
if (!datapackId && dry) {
  console.log('create Meko datapack (the id goes in the agent files)');
  datapackId = '<new-datapack-id>';
}
if (!datapackId) {
  if (!process.env.MEKO_API_KEY) fail('Set MEKO_API_KEY (Meko Cloud) so init can create the datapack, or pass an existing one with --datapack <id>.');
  try {
    const created = await createDatapack({ apiKey: process.env.MEKO_API_KEY, project: plan({ cwd, datapackId: '', project }).name });
    datapackId = created.id;
    console.log(`create Meko datapack ${created.name} (${created.id})`);
  } catch (e) { fail(`Could not create the datapack, nothing was written. ${e.message}`); }
}
const { name, steps } = plan({ cwd, datapackId, project });
for (const s of steps) console.log(`${s.action.padEnd(6)} ${relative(cwd, s.path) || '.'}${s.reason ? `  (${s.reason})` : ''}`);
if (dry) { console.log('\nDry run: nothing written.'); process.exit(0); }
apply(steps);
console.log(`\nOneContext set up for "${name}" with datapack ${datapackId}.\n\n${nextSteps()}`);
