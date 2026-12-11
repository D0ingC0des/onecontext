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
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { saveRun, type RunRecord } from './db.js';
import { assertCanRun, benchTmp, CLAUDE_EXE, claudeArgs, ISOLATED, parseStream, type Trace } from './claude-headless.js';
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

function prompt(task: Task): string {
  return [
    `Task ${task.id}: ${task.title}.`,
    task.spec,
    'Implement it in apps/taskapi, following this team\'s standards. Do not commit. When done, reply with one sentence.',
  ].join('\n\n');
}

function prepareWorktree(runId: string, mode: Mode): string {
  const wt = mkdtempSync(join(benchTmp(), `oc-${runId}-`));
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

/** Trace of the last Claude run. Codex runs are not traced. */
let lastTrace: Trace | null = null;

function runClaude(wt: string, mode: Mode, text: string): Usage {
  const cfg = join(wt, '..', `mcp-${Date.now()}.json`);
  const servers = mode === 'meko'
    ? { meko: { type: 'http', url: 'https://mcp.mekodata.ai/mcp', headers: { Authorization: `Bearer ${process.env.MEKO_API_KEY}` } } }
    : {};
  writeFileSync(cfg, JSON.stringify({ mcpServers: servers }));
  try {
    const args = claudeArgs({ cwd: wt, model: MODEL_CLAUDE, mcpConfig: cfg, allowedTools: ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash(pnpm:*)', 'mcp__meko__*'] });
    const r = spawnSync(CLAUDE_EXE, args, { cwd: wt, input: text, encoding: 'utf8', timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`claude exited ${r.status}: ${r.stderr.slice(0, 400)}`);
    const trace = parseStream(r.stdout);
    lastTrace = trace;
    return usageFromClaude(JSON.stringify(trace.final));
  } finally {
    rmSync(cfg, { force: true }); // the file holds the Meko key
  }
}

/**
 * Isolated Codex: a fresh CODEX_HOME holding only the login and the Meko server, so the operator's Codex skills,
 * plugins, memories and history never reach the agent (same reason as --bare for Claude Code).
 */
/** Meko searches seen in the last Codex event stream. */
let lastCodexSearches = 0;

function codexEnv(): NodeJS.ProcessEnv {
  if (!ISOLATED) return process.env;
  const home = join(benchTmp(), 'codex-home');
  mkdirSync(home, { recursive: true });
  copyFileSync(join(homedir(), '.codex', 'auth.json'), join(home, 'auth.json'));
  writeFileSync(join(home, 'config.toml'), '[mcp_servers.meko]\nurl = "https://mcp.mekodata.ai/mcp"\nbearer_token_env_var = "MEKO_API_KEY"\ndefault_tools_approval_mode = "approve"\n');
  return { ...process.env, CODEX_HOME: home };
}

function runCodex(wt: string, mode: Mode, text: string): Usage {
  const args = ['exec', '--json', '--sandbox', 'workspace-write', '-c', 'approval_policy="never"'];
  if (mode === 'baseline') args.push('-c', 'mcp_servers.meko.enabled=false');
  const r = spawnSync('codex', [...args, '-'], { cwd: wt, input: text, encoding: 'utf8', timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32', env: codexEnv() });
  if (r.status !== 0) throw new Error(`codex exited ${r.status}: ${r.stderr.slice(0, 400)}`);
  lastCodexSearches = (r.stdout.match(/"server":"meko","tool":"(context_search|memory_search|knowledgebase_search)"/g) ?? []).length;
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

async function save(rec: RunRecord, violations: Violation[]): Promise<void> {
  appendFileSync(join(RESULTS, 'runs.jsonl'), JSON.stringify({ ...rec, violations }) + '\n');
  if (process.env.DATABASE_URL) await saveRun(process.env.DATABASE_URL, rec, violations);
}

const tasks = (JSON.parse(readFileSync(join(ROOT, 'bench', 'tasks.json'), 'utf8')) as Task[])
  .filter((t) => arg('tasks', 'all') === 'all' || arg('tasks', '').split(',').includes(t.id));
const modes = arg('modes', 'baseline,meko').split(',') as Mode[];
const agents = arg('agents', 'claude').split(',') as Agent[];
const repeat = Number(arg('repeat', '1'));
if (agents.includes('claude')) assertCanRun();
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
        lastTrace = null;
        try {
          wt = prepareWorktree(runId, mode);
          const usage = agent === 'claude' ? runClaude(wt, mode, prompt(task)) : runCodex(wt, mode, prompt(task));
          const ev = evaluate(wt);
          // runClaude sets lastTrace; TypeScript cannot see the assignment through the call.
          const trace = lastTrace as Trace | null;
          writeFileSync(join(RESULTS, 'patches', `${runId}.patch`), ev.patch);
          const rec = {
            run_id: runId, task_id: task.id, title: task.title, spec: task.spec, rules: task.rules, agent, mode, rep, model: agent === 'claude' ? MODEL_CLAUDE : null,
            started_at: started, finished_at: new Date().toISOString(),
            input_tokens: usage.input_tokens, output_tokens: usage.output_tokens, total_tokens: usage.input_tokens + usage.output_tokens, cache_read_tokens: usage.cache_read_tokens ?? null, cost_usd: usage.cost_usd ?? null,
            tests_passed: ev.testsPassed, files_changed: ev.changed.length,
            ...(agent === 'claude' && trace ? {
              isolated: ISOLATED,
              meko_searches: (trace.tools['mcp__meko__context_search'] ?? 0) + (trace.tools['mcp__meko__memory_search'] ?? 0) + (trace.tools['mcp__meko__knowledgebase_search'] ?? 0),
              tool_calls: trace.tools,
              mcp_status: trace.mcpStatus,
            } : {}),
            ...(agent === 'codex' ? { isolated: ISOLATED, meko_searches: mode === 'meko' ? lastCodexSearches : undefined } : {}),
            patch_path: `bench/results/patches/${runId}.patch`,
          };
          const contamination = agent === 'claude' ? (trace?.contamination ?? []) : [];
          if (contamination.length) {
            // Kept for the record, never sent to the database the dashboard reads.
            appendFileSync(join(RESULTS, 'contaminated.jsonl'), JSON.stringify({ ...rec, violations: ev.violations, contamination }) + '\n');
            console.log(`  INVALID (${contamination.join('; ')}): not saved to the database`);
          } else {
            await save(rec, ev.violations);
          }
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
