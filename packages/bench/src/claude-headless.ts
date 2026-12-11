// Shared Claude Code headless invocation for both runners (run.ts, realworld.ts).
//
// Isolation (default): `--bare` skips CLAUDE.md auto-discovery, auto-memory, hooks and plugins, so the operator's
// ~/.claude/CLAUDE.md and personal skills never reach the agent. Verified on 2026-12-11: without it, the agent read the
// operator's global CLAUDE.md even with `--setting-sources project`. `--bare` authenticates only with ANTHROPIC_API_KEY.
// The repository's own CLAUDE.md, if any, is passed explicitly, since auto-discovery is off.
//
// Every run is also checked after the fact: a Skill call or a mention of the operator's memory marks it contaminated.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const CLAUDE_EXE = join(process.env.APPDATA ?? '', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');

export const ISOLATED = process.env.BENCH_ISOLATED !== '0';

export function claudeArgs(opts: { cwd: string; model: string; mcpConfig: string; allowedTools: string[] }): string[] {
  const args = ['-p', '--output-format', 'stream-json', '--verbose', '--model', opts.model];
  if (ISOLATED) {
    args.push('--bare', '--disable-slash-commands');
    const projectMd = join(opts.cwd, 'CLAUDE.md');
    if (existsSync(projectMd)) args.push('--append-system-prompt-file', projectMd);
  } else {
    args.push('--setting-sources', 'project');
  }
  args.push('--strict-mcp-config', '--mcp-config', opts.mcpConfig, '--permission-mode', 'acceptEdits', '--allowedTools', ...opts.allowedTools);
  return args;
}

export function assertCanRun(): void {
  if (ISOLATED && !process.env.ANTHROPIC_API_KEY) {
    throw new Error('Isolated mode (--bare) needs ANTHROPIC_API_KEY. BENCH_ISOLATED=0 runs without isolation, and its results are marked contaminated.');
  }
}

export interface Trace {
  final: Record<string, any>;
  result: string;
  numTurns: number | null;
  isError: boolean;
  tools: Record<string, number>;
  mcpStatus: string;
  /** What the session had available at start (from the init event): instruction sources the agent could draw on without calling a tool. */
  skillsAvailable: number;
  slashCommandsAvailable: number;
  /** Empty when clean. Any entry means the run saw something that is not the repository's. */
  contamination: string[];
}

/** Markers that only exist in the operator's personal setup, never in a benchmarked repository. */
const OPERATOR_MARKERS = /central memory|mem[oó]ria central|MEMORY-extendida|Session Start Protocol/i;

export function parseStream(stdout: string): Trace {
  const events = stdout.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l) as Record<string, any>);
  const tools: Record<string, number> = {};
  const texts: string[] = [];
  for (const e of events) {
    if (e.type !== 'assistant') continue;
    for (const c of e.message?.content ?? []) {
      if (c.type === 'tool_use') tools[c.name] = (tools[c.name] ?? 0) + 1;
      if (c.type === 'text') texts.push(String(c.text));
    }
  }
  // A Meko call that errored means the run did not test "with Meko" (seen 2026-12-11: HTTP 500 on conversation_create).
  const mekoIds = new Set<string>();
  let mekoErrors = 0;
  for (const e of events) {
    for (const c of e.message?.content ?? []) {
      if (c.type === 'tool_use' && String(c.name).startsWith('mcp__meko__')) mekoIds.add(c.id);
      if (c.type === 'tool_result' && c.is_error && mekoIds.has(c.tool_use_id)) mekoErrors++;
    }
  }
  const init = events.find((e) => e.type === 'system' && e.subtype === 'init');
  const final = [...events].reverse().find((e) => e.type === 'result');
  if (!final) throw new Error('no result event from claude');
  const result = String(final.result ?? '');
  const contamination: string[] = [];
  if (!ISOLATED) contamination.push('run without --bare');
  // A denied file write means the agent's change never landed (Bash outside the allowlist is denied on purpose, in both modes).
  const denials = (final.permission_denials ?? []).filter((d: { tool_name?: string }) => /^(Edit|Write|MultiEdit|NotebookEdit)$/.test(d.tool_name ?? '')).length;
  if (denials) contamination.push(`${denials} file writes denied (the agent's change did not land)`);
  if (mekoErrors) contamination.push(`${mekoErrors} Meko calls failed (Meko was unavailable to the agent)`);
  if (tools.Skill) contamination.push(`Skill called ${tools.Skill}x`);
  if (ISOLATED && (init?.skills ?? []).length) contamination.push(`${(init?.skills ?? []).length} skills available despite isolation`);
  if (OPERATOR_MARKERS.test([...texts, result].join('\n'))) contamination.push('agent mentioned the operator memory');
  return {
    final, result: result.slice(0, 1000), numTurns: final.num_turns ?? null, isError: Boolean(final.is_error), tools,
    mcpStatus: (init?.mcp_servers ?? []).map((m: { name: string; status: string }) => `${m.name}:${m.status}`).join(',') || 'none',
    contamination,
    skillsAvailable: (init?.skills ?? []).length,
    slashCommandsAvailable: (init?.slash_commands ?? []).length,
  };
}

/**
 * Where run clones live. Not os.tmpdir(): on Windows it returns an 8.3 short path (C:\Users\USURIO~2\...) whenever the
 * profile name has non-ASCII characters, and Claude Code refuses writes to paths with that pattern without a manual
 * approval, which headless runs cannot give. Every Edit by absolute path was silently rejected (found 2026-12-11).
 */
export const BENCH_TMP = process.env.BENCH_TMP ?? (process.platform === 'win32' ? 'E:\\tmp\\oc-bench' : '/tmp/oc-bench');

export function benchTmp(): string {
  mkdirSync(BENCH_TMP, { recursive: true });
  return BENCH_TMP;
}

/**
 * Isolated Codex: a fresh CODEX_HOME holding only the login and the Meko server, so the operator's Codex skills,
 * plugins, memories and history never reach the agent (same reason as --bare for Claude Code).
 */
export function codexEnv(): NodeJS.ProcessEnv {
  if (!ISOLATED) return process.env;
  const home = join(benchTmp(), 'codex-home');
  mkdirSync(home, { recursive: true });
  copyFileSync(join(homedir(), '.codex', 'auth.json'), join(home, 'auth.json'));
  writeFileSync(join(home, 'config.toml'), '[mcp_servers.meko]\nurl = "https://mcp.mekodata.ai/mcp"\nbearer_token_env_var = "MEKO_API_KEY"\ndefault_tools_approval_mode = "approve"\n');
  return { ...process.env, CODEX_HOME: home };
}

/** Codex `exec --json` run: the command line both runners use (prompt over stdin; shell:true would split it on spaces). */
export function codexArgs(mode: 'baseline' | 'meko'): string[] {
  // On Windows, workspace-write is silently read-only unless the native sandbox runs unelevated (found 2026-12-11:
  // every Codex patch came out empty). "elevated" waits for a UAC prompt, which a headless run never answers.
  const args = ['exec', '--json', '--sandbox', 'workspace-write', '-c', 'approval_policy="never"'];
  if (process.platform === 'win32') args.push('-c', 'windows.sandbox="unelevated"');
  if (mode === 'baseline') args.push('-c', 'mcp_servers.meko.enabled=false');
  return [...args, '-'];
}

/** Meko calls and failures in a Codex event stream (mcp tool-call items name the server and the tool). */
export function codexMekoCalls(stdout: string): { tools: Record<string, number>; errors: number } {
  const tools: Record<string, number> = {};
  let errors = 0;
  for (const line of stdout.split('\n')) {
    if (!line.startsWith('{') || !line.includes('"meko"')) continue;
    const e = JSON.parse(line) as { type?: string; item?: { type?: string; server?: string; tool?: string; status?: string; error?: unknown } };
    const it = e.item;
    if (e.type !== 'item.completed' || it?.type !== 'mcp_tool_call' || it.server !== 'meko' || !it.tool) continue;
    tools[`mcp__meko__${it.tool}`] = (tools[`mcp__meko__${it.tool}`] ?? 0) + 1;
    if (it.status === 'failed' || it.error) errors++;
  }
  return { tools, errors };
}
