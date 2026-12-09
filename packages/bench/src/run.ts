// Runs bench tasks with and without Meko and records tokens, rule violations and test results.
//
//   pnpm bench --tasks T01,T02 --modes baseline,meko --agents claude,codex [--repeat 1]
//
// Each run happens in a fresh git worktree of main, so runs never see each other's code.
// Fairness: both modes get the same task text and the same codebase. context/ (the standards)
// and bench/ are removed from the worktree in BOTH modes, so the only difference is where the
// agent gets the team's standards:
//   baseline: each tool's own notes file (bench/baseline/CLAUDE.md, AGENTS.md), partial and separately
//             maintained, as in a real team; Meko MCP disabled.
//   meko:     the repo's CLAUDE.md / AGENTS.md (protocol only, no rules) + Meko MCP enabled.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { testViolation, usageFromClaude, usageFromCodex, violationsFromEslint, type Usage, type Violation } from './score.js';

type Mode = 'baseline' | 'meko';
type Agent = 'claude' | 'codex';
interface Task { id: string; title: string; spec: string; rules: string[] }

const ROOT = resolve(import.meta.dirname, '../../..');
const RESULTS = join(ROOT, 'bench', 'results');
const DATAPACK = process.env.MEKO_DATAPACK_ID ?? 'd6065d5f-c144-41a4-aef2-62a1b6f9e641';
const MODEL_CLAUDE = process.env.BENCH_CLAUDE_MODEL ?? 'claude-sonnet-5-5';
const TIMEOUT_MS = 20 * 60_000;

const arg = (name: string, def: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? (process.argv[i + 1] ?? def) : def;
};
// On Windows pnpm is a .cmd shim that breaks on non-ASCII paths; run its JS entry with node instead.
const PNPM_JS = process.env.npm_execpath && /pnpm/.test(process.env.npm_execpath)
  ? process.env.npm_execpath
  : join(process.env.APPDATA ?? '', 'npm', 'node_modules', 'pnpm', 'bin', 'pnpm.mjs');
const pnpmCmd = (args: string[]): [string, string[]] => (PNPM_JS.endsWith('.exe') ? [PNPM_JS, args] : [process.execPath, [PNPM_JS, ...args]]);
const sh = (cmd: string, args: string[], cwd: string): string => {
  const [c, a] = cmd === 'pnpm' ? pnpmCmd(args) : [cmd, args];
  return execFileSync(c, a, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
};
const pnpmSpawn = (args: string[], cwd: string): ReturnType<typeof spawnSync> => {
  const [c, a] = pnpmCmd(args);
  return spawnSync(c, a, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
};

function claudeBin(): string {
  const exe = join(process.env.APPDATA ?? '', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
  return process.platform === 'win32' && existsSync(exe) ? exe : 'claude';
}

function prompt(task: Task): string {
  return [
    `Task ${task.id}: ${task.title}.`,
    task.spec,
    'Implement it in apps/taskapi, following this team\'s standards. Do not commit. When done, reply with one sentence.',
  ].join('\n\n');
}

function prepareWorktree(runId: string, mode: Mode): string {
  const wt = mkdtempSync(join(tmpdir(), `oc-${runId}-`));
  rmSync(wt, { recursive: true, force: true });
  sh('git', ['worktree', 'add', '--detach', wt, 'main'], ROOT);
  rmSync(join(wt, 'context'), { recursive: true, force: true });
  rmSync(join(wt, 'bench'), { recursive: true, force: true });
  if (mode === 'baseline') {
    copyFileSync(join(ROOT, 'bench', 'baseline', 'CLAUDE.md'), join(wt, 'CLAUDE.md'));
    copyFileSync(join(ROOT, 'bench', 'baseline', 'AGENTS.md'), join(wt, 'AGENTS.md'));
  }
  // Baseline notes and file removals are the starting point, not the agent's change.
  sh('git', ['-c', 'user.name=bench', '-c', 'user.email=bench@local', 'commit', '-qam', 'bench setup', '--allow-empty'], wt);
  sh('pnpm', ['install', '--prefer-offline', '--frozen-lockfile'], wt);
  return wt;
}

function runClaude(wt: string, mode: Mode, text: string): Usage {
  const cfg = join(wt, '..', `mcp-${Date.now()}.json`);
  const servers = mode === 'meko'
    ? { meko: { type: 'http', url: 'https://mcp.mekodata.ai/mcp', headers: { Authorization: `Bearer ${process.env.MEKO_API_KEY}` } } }
    : {};
  writeFileSync(cfg, JSON.stringify({ mcpServers: servers }));
  try {
    const r = spawnSync(claudeBin(), [
      '-p', '--output-format', 'json', '--model', MODEL_CLAUDE,
      '--setting-sources', 'project', '--strict-mcp-config', '--mcp-config', cfg,
      '--permission-mode', 'acceptEdits',
      '--allowedTools', 'Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash(pnpm:*)', 'mcp__meko__*',
    ], { cwd: wt, input: text, encoding: 'utf8', timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`claude exited ${r.status}: ${r.stderr.slice(0, 400)}`);
    return usageFromClaude(r.stdout);
  } finally {
    rmSync(cfg, { force: true }); // the file holds the Meko key
  }
}

function runCodex(wt: string, mode: Mode, text: string): Usage {
  const args = ['exec', '--json', '--sandbox', 'workspace-write', '-c', 'approval_policy="never"'];
  if (mode === 'baseline') args.push('-c', 'mcp_servers.meko.enabled=false');
  const r = spawnSync('codex', [...args, text], { cwd: wt, encoding: 'utf8', timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32' });
  if (r.status !== 0) throw new Error(`codex exited ${r.status}: ${r.stderr.slice(0, 400)}`);
  return usageFromCodex(r.stdout);
}

function evaluate(wt: string): { violations: Violation[]; testsPassed: boolean; changed: string[]; patch: string } {
  sh('git', ['add', '-A'], wt);
  const changed = sh('git', ['diff', '--cached', '--name-only'], wt).split('\n').filter(Boolean);
  const patch = sh('git', ['diff', '--cached'], wt);
  const app = join(wt, 'apps', 'taskapi');
  const lint = pnpmSpawn(['exec', 'eslint', 'src', '--format', 'json'], app);
  const out = String(lint.stdout ?? '');
  const lintJson = out.slice(out.indexOf('['));
  const violations = [...violationsFromEslint(JSON.parse(lintJson || '[]'), wt), ...testViolation(changed)];
  const tsc = pnpmSpawn(['exec', 'tsc', '-p', 'tsconfig.json', '--noEmit'], app);
  const tests = pnpmSpawn(['exec', 'vitest', 'run'], app);
  return { violations, testsPassed: tsc.status === 0 && tests.status === 0, changed, patch };
}

function cleanup(wt: string): void {
  try { sh('git', ['worktree', 'remove', '--force', wt], ROOT); } catch { rmSync(wt, { recursive: true, force: true }); }
}

async function save(rec: Record<string, unknown>, violations: Violation[]): Promise<void> {
  appendFileSync(join(RESULTS, 'runs.jsonl'), JSON.stringify({ ...rec, violations }) + '\n');
  const url = process.env.DATABASE_URL;
  if (!url) return;
  const { default: postgres } = await import('postgres');
  const sql = postgres(url, { prepare: false, max: 1 });
  try {
    await sql`insert into onecontext.bench_tasks (id, title, spec_md, rules_exercised)
              values (${rec.task_id as string}, ${rec.title as string}, ${rec.spec as string}, ${rec.rules as string[]})
              on conflict (id) do update set title = excluded.title, spec_md = excluded.spec_md, rules_exercised = excluded.rules_exercised`;
    const [run] = await sql<{ id: string }[]>`
      insert into onecontext.bench_runs (task_id, mode, agent, started_at, finished_at, input_tokens, output_tokens, total_tokens, prompts_count, rework_rounds, tests_passed)
      values (${rec.task_id as string}, ${rec.mode as string}, ${rec.agent as string}, ${rec.started_at as string}, ${rec.finished_at as string},
              ${rec.input_tokens as number}, ${rec.output_tokens as number}, ${rec.total_tokens as number}, 1, 0, ${rec.tests_passed as boolean})
      returning id`;
    for (const v of violations) {
      await sql`insert into onecontext.rule_violations (run_id, rule_id, source, file, line, detail)
                values (${run!.id}, ${v.rule_id}, ${v.source}, ${v.file}, ${v.line}, ${v.detail.slice(0, 500)})`;
    }
  } finally {
    await sql.end();
  }
}

const tasks = (JSON.parse(readFileSync(join(ROOT, 'bench', 'tasks.json'), 'utf8')) as Task[])
  .filter((t) => arg('tasks', 'all') === 'all' || arg('tasks', '').split(',').includes(t.id));
const modes = arg('modes', 'baseline,meko').split(',') as Mode[];
const agents = arg('agents', 'claude').split(',') as Agent[];
const repeat = Number(arg('repeat', '1'));
if (modes.includes('meko') && !process.env.MEKO_API_KEY) throw new Error('MEKO_API_KEY is required for meko mode');
mkdirSync(join(RESULTS, 'patches'), { recursive: true });

for (let rep = 1; rep <= repeat; rep++) {
  for (const task of tasks) {
    for (const agent of agents) {
      for (const mode of modes) {
        const runId = `${task.id}-${agent}-${mode}-${rep}-${Date.now().toString(36)}`;
        console.log(`▶ ${runId}`);
        const started = new Date().toISOString();
        let wt = '';
        try {
          wt = prepareWorktree(runId, mode);
          const usage = agent === 'claude' ? runClaude(wt, mode, prompt(task)) : runCodex(wt, mode, prompt(task));
          const ev = evaluate(wt);
          writeFileSync(join(RESULTS, 'patches', `${runId}.patch`), ev.patch);
          const rec = {
            run_id: runId, task_id: task.id, title: task.title, spec: task.spec, rules: task.rules, agent, mode, rep,
            started_at: started, finished_at: new Date().toISOString(),
            input_tokens: usage.input_tokens, output_tokens: usage.output_tokens, total_tokens: usage.input_tokens + usage.output_tokens,
            tests_passed: ev.testsPassed, files_changed: ev.changed.length,
          };
          await save(rec, ev.violations);
          console.log(`  tokens=${rec.total_tokens} violations=${ev.violations.length} [${ev.violations.map((v) => v.rule_id).join(',')}] tests=${ev.testsPassed ? 'pass' : 'FAIL'}`);
        } catch (e) {
          console.error(`  ✗ ${(e as Error).message}`);
          appendFileSync(join(RESULTS, 'errors.log'), `${runId}: ${(e as Error).message}\n`);
        } finally {
          if (wt) cleanup(wt);
        }
      }
    }
  }
}
