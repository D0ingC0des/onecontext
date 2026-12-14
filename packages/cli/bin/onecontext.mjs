#!/usr/bin/env node
// Commands: init [--datapack <id>] [--name <project>] [--dry-run], and upload (uploads ./context).
// MEKO_API_KEY must be set to create a datapack or to upload.
import { existsSync } from 'node:fs';
import { relative } from 'node:path';
import { apply, findDatapackId, nextSteps, plan } from '../src/init.mjs';
import { createDatapack } from '../src/meko.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const flag = (n) => { const i = rest.indexOf(`--${n}`); return i >= 0 ? rest[i + 1] : undefined; };
const fail = (msg) => { console.error(msg); process.exit(1); };
const cwd = process.cwd();
// The same file runs from npm and from GitHub (whole repository); messages show the command that works for each.
const fromGitHub = existsSync(new URL('../../../scripts/upload-context.mjs', import.meta.url));
const runner = fromGitHub ? 'npx --allow-git=all github:D0ingC0des/onecontext' : 'npx onecontext-meko';

if (cmd === 'upload') {
  process.env.MEKO_DATAPACK_ID ||= findDatapackId({ cwd }) ?? '';
  if (!process.env.MEKO_DATAPACK_ID) fail('No datapack found here: run init first or set MEKO_DATAPACK_ID.');
  if (!process.env.MEKO_API_KEY) fail('Set MEKO_API_KEY (Meko Cloud) first.');
  await import('../src/upload.mjs');
  process.exit(0);
}
if (cmd !== 'init') {
  console.log(`Usage: ${runner} init [--datapack <meko-datapack-id>] [--name <project>] [--dry-run]\n       ${runner} upload`);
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
console.log(`\nOneContext set up for "${name}" with datapack ${datapackId}.\n\n${nextSteps(runner)}`);
