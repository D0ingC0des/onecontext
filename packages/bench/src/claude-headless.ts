// Shared Claude Code headless invocation for both runners (run.ts, realworld.ts).
//
// Isolation (default): `--bare` skips CLAUDE.md auto-discovery, auto-memory, hooks and plugins, so the operator's
// ~/.claude/CLAUDE.md and personal skills never reach the agent. Verified on 2026-12-11: without it, the agent read the
// operator's global CLAUDE.md even with `--setting-sources project`. `--bare` authenticates only with ANTHROPIC_API_KEY.
// The repository's own CLAUDE.md, if any, is passed explicitly, since auto-discovery is off.
//
// Every run is also checked after the fact: a Skill call or a mention of the operator's memory marks it contaminated.
import { existsSync } from 'node:fs';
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
  const init = events.find((e) => e.type === 'system' && e.subtype === 'init');
  const final = [...events].reverse().find((e) => e.type === 'result');
  if (!final) throw new Error('no result event from claude');
  const result = String(final.result ?? '');
  const contamination: string[] = [];
  if (!ISOLATED) contamination.push('run without --bare');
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
