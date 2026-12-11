// Real-world check (Pi /todos #193): the same task, with and without Meko, in a fresh clone of a public repo.
//
//   pnpm realworld --tasks T1,T2 --modes baseline,meko
//
// baseline: the repository exactly as published (no agent notes), Meko MCP off.
// meko:     CLAUDE.md written by `onecontext init` (protocol only, no rules) + Meko MCP on.
// Scoring: hidden checks (bench/realworld/<repo>/checks), copied in only after the agent finishes,
// plus the repo's own suite and tsc. Tokens from the agent's own usage report.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { usageFromClaude, type Usage } from './score.js';
// @ts-expect-error plain ESM module without types
import { apply, plan } from '../../cli/src/init.mjs';

type Mode = 'baseline' | 'meko';
interface Task { id: string; title: string; spec: string; rules: string[] }

const ROOT = resolve(import.meta.dirname, '../../..');
const REPO = 'ofetch';
const DIR = join(ROOT, 'bench', 'realworld', REPO);
const SOURCE = process.env.REALWORLD_SOURCE ?? 'https://github.com/unjs/ofetch';
const COMMIT = '1dbc37fd1ceab832fc7c90cad81b1091c95ba563';
const DATAPACK = 'f435269e-2a8a-4b8d-af8c-86552afcb943';
const MODEL = process.env.BENCH_CLAUDE_MODEL ?? 'claude-sonnet-5-5';
const TIMEOUT_MS = 20 * 60_000;
// The pnpm shim has no .exe on Windows, so run its JS entry with node.
const PNPM_JS = join(process.env.APPDATA ?? '', 'npm', 'node_modules', 'pnpm', 'bin', 'pnpm.mjs');
const CLAUDE = join(process.env.APPDATA ?? '', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');

const arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? (process.argv[i + 1] ?? d) : d; };
const resolveCmd = (cmd: string, args: string[]): [string, string[]] => (cmd === 'pnpm' ? [process.execPath, [PNPM_JS, ...args]] : [cmd, args]);
const sh = (cmd: string, args: string[], cwd: string): string => { const [c, a] = resolveCmd(cmd, args); return execFileSync(c, a, { cwd, encoding: 'utf8', maxBuffer: 64 << 20 }); };
const run = (cmd: string, args: string[], cwd: string) => { const [c, a] = resolveCmd(cmd, args); return spawnSync(c, a, { cwd, encoding: 'utf8', maxBuffer: 64 << 20 }); };

function prepare(runId: string, mode: Mode): string {
  const wt = mkdtempSync(join(tmpdir(), `oc-rw-${runId}-`));
  sh('git', ['clone', '-q', SOURCE, wt], ROOT);
  sh('git', ['checkout', '-q', COMMIT], wt);
  if (mode === 'meko') apply(plan({ cwd: wt, datapackId: DATAPACK, project: REPO }).steps.filter((s: { path: string }) => !s.path.includes('context') && !s.path.endsWith('.mcp.json')));
  // The protocol file is the starting point, not the agent's change.
  sh('git', ['add', '-A'], wt);
  sh('git', ['-c', 'user.name=bench', '-c', 'user.email=bench@local', 'commit', '-qm', 'bench setup', '--allow-empty'], wt);
  sh('pnpm', ['install', '--prefer-offline', '--frozen-lockfile', '--ignore-scripts'], wt);
  return wt;
}

interface Trace { result: string; numTurns: number | null; isError: boolean; tools: Record<string, number>; mcpStatus: string }

function runClaude(wt: string, mode: Mode, text: string): Usage & { trace: Trace } {
  const cfg = join(wt, '..', `mcp-${Date.now()}.json`);
  const servers = mode === 'meko'
    ? { meko: { type: 'http', url: 'https://mcp.mekodata.ai/mcp', headers: { Authorization: `Bearer ${process.env.MEKO_API_KEY}` } } }
    : {};
  writeFileSync(cfg, JSON.stringify({ mcpServers: servers }));
  try {
    const r = spawnSync(CLAUDE, [
      '-p', '--output-format', 'stream-json', '--verbose', '--model', MODEL,
      '--setting-sources', 'project', '--strict-mcp-config', '--mcp-config', cfg,
      '--permission-mode', 'acceptEdits',
      '--allowedTools', 'Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash(pnpm:*)', 'mcp__meko__*',
    ], { cwd: wt, input: text, encoding: 'utf8', timeout: TIMEOUT_MS, maxBuffer: 64 << 20 });
    if (r.status !== 0) throw new Error(`claude exited ${r.status}: ${(r.stderr || r.stdout).slice(0, 400)}`);
    // stream-json: one event per line. Count every tool call, read MCP connection status from init, keep the final result.
    const events = r.stdout.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l) as Record<string, any>);
    const tools: Record<string, number> = {};
    for (const e of events) {
      if (e.type !== 'assistant') continue;
      for (const c of e.message?.content ?? []) if (c.type === 'tool_use') tools[c.name] = (tools[c.name] ?? 0) + 1;
    }
    const init = events.find((e) => e.type === 'system' && e.subtype === 'init');
    const final = [...events].reverse().find((e) => e.type === 'result');
    if (!final) throw new Error('no result event from claude');
    const usage = usageFromClaude(JSON.stringify(final));
    const trace: Trace = {
      result: String(final.result ?? '').slice(0, 1000), numTurns: final.num_turns ?? null, isError: Boolean(final.is_error), tools,
      mcpStatus: (init?.mcp_servers ?? []).map((m: { name: string; status: string }) => `${m.name}:${m.status}`).join(',') || 'none',
    };
    return { ...usage, trace };
  } finally {
    rmSync(cfg, { force: true }); // holds the Meko key
  }
}

function evaluate(wt: string, task: Task) {
  sh('git', ['add', '-A'], wt);
  const changed = sh('git', ['diff', '--cached', '--name-only'], wt).split('\n').filter(Boolean);
  const patch = sh('git', ['diff', '--cached'], wt);
  const suite = run('pnpm', ['exec', 'vitest', 'run'], wt);
  const tsc = run('pnpm', ['exec', 'tsc', '--noEmit'], wt);
  copyFileSync(join(DIR, 'checks', `${task.id}.check.test.ts`), join(wt, 'test', `${task.id}.check.test.ts`));
  const out = join(wt, '..', `checks-${Date.now()}.json`);
  run('pnpm', ['exec', 'vitest', 'run', `test/${task.id}.check.test.ts`, '--reporter=json', `--outputFile=${out}`], wt);
  const report = JSON.parse(readFileSync(out, 'utf8')) as { testResults: { assertionResults: { title: string; status: string }[] }[] };
  rmSync(out, { force: true });
  const checks = report.testResults.flatMap((f) => f.assertionResults.map((a) => ({ check: a.title, passed: a.status === 'passed' })));
  return { changed, patch, suitePassed: suite.status === 0, tscPassed: tsc.status === 0, checks };
}

const tasks = (JSON.parse(readFileSync(join(DIR, 'tasks.json'), 'utf8')) as Task[])
  .filter((t) => arg('tasks', 'all') === 'all' || arg('tasks', '').split(',').includes(t.id));
const modes = arg('modes', 'baseline,meko').split(',') as Mode[];
if (modes.includes('meko') && !process.env.MEKO_API_KEY) throw new Error('MEKO_API_KEY is required for meko mode');
const RESULTS = join(DIR, 'results');
mkdirSync(join(RESULTS, 'patches'), { recursive: true });

for (const task of tasks) {
  for (const mode of modes) {
    const runId = `${task.id}-claude-${mode}-${Date.now().toString(36)}`;
    console.log(`▶ ${runId}`);
    const started = new Date().toISOString();
    let wt = '';
    try {
      wt = prepare(runId, mode);
      const text = `${task.spec}\n\nWork in this repository. Do not commit. When done, reply with one sentence.`;
      const usage = runClaude(wt, mode, text);
      const ev = evaluate(wt, task);
      writeFileSync(join(RESULTS, 'patches', `${runId}.patch`), ev.patch);
      const rec = {
        run_id: runId, repo: REPO, commit: COMMIT, task_id: task.id, rules: task.rules, agent: 'claude', model: MODEL, mode,
        started_at: started, finished_at: new Date().toISOString(),
        input_tokens: usage.input_tokens, output_tokens: usage.output_tokens, total_tokens: usage.input_tokens + usage.output_tokens,
        cost_usd: usage.cost_usd ?? null, files_changed: ev.changed.length,
        suite_passed: ev.suitePassed, tsc_passed: ev.tscPassed, checks: ev.checks,
        convention_followed: ev.checks.every((c) => c.passed),
        num_turns: usage.trace.numTurns, is_error: usage.trace.isError, mcp_status: usage.trace.mcpStatus,
        tool_calls: usage.trace.tools, final_message: usage.trace.result,
      };
      appendFileSync(join(RESULTS, 'runs.jsonl'), JSON.stringify(rec) + '\n');
      console.log(`  mcp=${rec.mcp_status} turns=${rec.num_turns} tools=${JSON.stringify(rec.tool_calls)}
  tokens=${rec.total_tokens} cost=${rec.cost_usd} checks=${ev.checks.filter((c) => c.passed).length}/${ev.checks.length} suite=${ev.suitePassed} tsc=${ev.tscPassed}`);
    } catch (e) {
      console.error(`  ✗ ${(e as Error).message}`);
      appendFileSync(join(RESULTS, 'errors.log'), `${runId}: ${(e as Error).message}\n`);
    } finally {
      if (wt) rmSync(wt, { recursive: true, force: true });
    }
  }
}
