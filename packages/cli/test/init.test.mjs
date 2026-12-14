import { strict as assert } from 'node:assert';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { apply, CODEX_SERVER, codexConfigStep, findDatapackId, MARKER, mcpJsonStep, plan, slug } from '../src/init.mjs';

const fake = (files) => (p) => files[p] ?? null;
const DP = 'dp-123';

test('slug makes a safe agent_id segment', () => {
  assert.equal(slug('Meu Repositório_API'), 'meu-repositorio-api');
  assert.equal(slug('***'), 'project');
});

test('creates both agent files and a context skeleton in an empty repo', () => {
  const { name, steps } = plan({ cwd: '/r/my-api', datapackId: DP, read: fake({}) });
  assert.equal(name, 'my-api');
  assert.deepEqual(steps.map((s) => s.action), Array(6).fill('create'));
  const claude = steps.find((s) => s.path.endsWith('CLAUDE.md')).content;
  assert.match(claude, /`claude_code:my-api`/);
  assert.match(claude, /`dp-123`/);
  // context_search misses approved learnings, so the protocol must name both searches.
  for (const s of steps.filter((x) => /(CLAUDE|AGENTS)\.md$/.test(x.path))) assert.match(s.content, /`context_search`[\s\S]*`knowledgebase_search`/);
  assert.match(steps.find((s) => s.path.endsWith('AGENTS.md')).content, /`codex:my-api`/);
});

test('appends to an existing file and keeps what was there', () => {
  const { steps } = plan({ cwd: '/r', datapackId: DP, project: 'x', read: fake({ [join('/r', 'CLAUDE.md')]: '# Mine\n\nKeep me.\n' }) });
  const s = steps.find((x) => x.path.endsWith('CLAUDE.md'));
  assert.equal(s.action, 'append');
  assert.ok(s.content.startsWith('# Mine\n\nKeep me.\n\n' + MARKER));
});

test('never touches a file that already has the Meko section, nor an existing context/', () => {
  const files = { [join('/r', 'AGENTS.md')]: `# A\n\n${MARKER}\n`, [join('/r', 'context', 'STYLE_GUIDE.md')]: '# mine' };
  const { steps } = plan({ cwd: '/r', datapackId: DP, read: fake(files) });
  assert.equal(steps.find((s) => s.path.endsWith('AGENTS.md')).action, 'skip');
  assert.equal(steps.filter((s) => s.path.includes('context')).length, 1);
  assert.equal(steps.find((s) => s.path.includes('context')).action, 'skip');
});

test('apply writes to disk and a second run changes nothing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rulerecall-'));
  writeFileSync(join(dir, 'CLAUDE.md'), '# Existing\n');
  apply(plan({ cwd: dir, datapackId: DP }).steps);
  const first = readFileSync(join(dir, 'CLAUDE.md'), 'utf8');
  assert.ok(first.includes(MARKER));
  const again = plan({ cwd: dir, datapackId: DP }).steps;
  assert.ok(again.every((s) => s.action === 'skip'));
  assert.equal(findDatapackId({ cwd: dir }), DP);
});

test('.mcp.json: created with the key as a variable, merged into an existing file, skipped when present', () => {
  const created = mcpJsonStep('/r/.mcp.json', null);
  assert.equal(created.action, 'create');
  assert.equal(JSON.parse(created.content).mcpServers.meko.headers.Authorization, 'Bearer ${MEKO_API_KEY}');
  const merged = JSON.parse(mcpJsonStep('/r/.mcp.json', JSON.stringify({ mcpServers: { other: { type: 'stdio' } } })).content);
  assert.deepEqual(Object.keys(merged.mcpServers), ['other', 'meko']);
  assert.equal(mcpJsonStep('/r/.mcp.json', JSON.stringify({ mcpServers: { meko: {} } })).action, 'skip');
  assert.equal(mcpJsonStep('/r/.mcp.json', '{ broken').action, 'skip');
});

test('.codex/config.toml: created, appended to existing settings, skipped when present', () => {
  assert.equal(codexConfigStep('/r/c', null).content, CODEX_SERVER);
  assert.equal(codexConfigStep('/r/c', 'model = "x"\n').content, `model = "x"\n\n${CODEX_SERVER}`);
  assert.equal(codexConfigStep('/r/c', CODEX_SERVER).action, 'skip');
  assert.match(CODEX_SERVER, /bearer_token_env_var = "MEKO_API_KEY"/);
});

test('findDatapackId ignores files without the Meko section and falls back to AGENTS.md', () => {
  const other = { [join('/r', 'CLAUDE.md')]: '# Mine\n- Datapack id: `not-ours`\n' };
  assert.equal(findDatapackId({ cwd: '/r', read: fake(other) }), null);
  const both = { ...other, [join('/r', 'AGENTS.md')]: `${MARKER}\n- Datapack id: \`dp-9\`\n` };
  assert.equal(findDatapackId({ cwd: '/r', read: fake(both) }), 'dp-9');
});
