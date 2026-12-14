import { strict as assert } from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

// npm publishes only bin/ and src/: an import that leaves the package works in the repo and breaks once installed.
test('published files import only Node built-ins and files inside the package', () => {
  const root = new URL('../', import.meta.url);
  for (const dir of ['bin/', 'src/']) {
    for (const file of readdirSync(new URL(dir, root))) {
      const code = readFileSync(new URL(dir + file, root), 'utf8');
      for (const [, spec] of code.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)) {
        if (spec.startsWith('node:')) continue;
        const target = new URL(spec, new URL(dir + file, root)).href;
        assert.ok(spec.startsWith('.') && target.startsWith(root.href), `${dir}${file} imports ${spec}`);
      }
    }
  }
});
