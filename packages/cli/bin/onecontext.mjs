#!/usr/bin/env node
// Usage: npx --allow-git=all github:D0ingC0des/onecontext init --datapack <id> [--name <project>] [--dry-run]
//        npx --allow-git=all github:D0ingC0des/onecontext upload   (MEKO_API_KEY and MEKO_DATAPACK_ID set; uploads ./context)
import { relative } from 'node:path';
import { apply, nextSteps, plan } from '../src/init.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const flag = (n) => { const i = rest.indexOf(`--${n}`); return i >= 0 ? rest[i + 1] : undefined; };

if (cmd === 'upload') {
  // Same script the repo uses for its own datapack: one source, run from the caller's directory.
  await import('../../../scripts/upload-context.mjs');
  process.exit(0);
}
if (cmd !== 'init') {
  console.log('Usage: onecontext init --datapack <meko-datapack-id> [--name <project>] [--dry-run]\n       onecontext upload');
  process.exit(cmd ? 1 : 0);
}
const datapackId = flag('datapack') ?? process.env.MEKO_DATAPACK_ID;
if (!datapackId) {
  console.error('Missing the datapack id: pass --datapack <id> or set MEKO_DATAPACK_ID (create one in Meko Cloud).');
  process.exit(1);
}
const dry = rest.includes('--dry-run');
const cwd = process.cwd();
const { name, steps } = plan({ cwd, datapackId, project: flag('name') });
for (const s of steps) console.log(`${s.action.padEnd(6)} ${relative(cwd, s.path) || '.'}${s.reason ? `  (${s.reason})` : ''}`);
if (dry) { console.log('\nDry run: nothing written.'); process.exit(0); }
apply(steps);
console.log(`\nOneContext set up for "${name}" with datapack ${datapackId}.\n\n${nextSteps(datapackId)}`);
