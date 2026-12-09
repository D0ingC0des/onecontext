// Local alternative to the API: runs the review through Claude Code headless (`claude -p`),
// isolated from user settings, MCP servers and tools so only the review prompt is sent.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULT_MODEL } from './llm.js';
import type { ReviewDeps, ReviewResult } from './review.js';

const SCHEMA_HINT = `Return ONLY a JSON object, no prose, no code fence:
{"verdict":"approve"|"request_changes","summary":string,"violations":[{"rule_id":"R01".."R08","file":string,"line":number|null,"detail":string,"memory_ref":string}]}`;

/** Extract the first JSON object from model text (tolerates a code fence). */
export function extractJson(text: string): ReviewResult {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error(`no JSON in model output: ${text.slice(0, 200)}`);
  return JSON.parse(text.slice(start, end + 1)) as ReviewResult;
}

/** On Windows `claude` is a .cmd shim that needs a shell (which drops empty args); call the .exe directly. */
export function claudeBin(): string {
  if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
  const exe = join(process.env.APPDATA ?? '', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
  return process.platform === 'win32' && existsSync(exe) ? exe : 'claude';
}

export function claudeCliLlm(model = DEFAULT_MODEL): ReviewDeps['llm'] {
  const dir = mkdtempSync(join(tmpdir(), 'onecontext-review-'));
  const mcp = join(dir, 'empty-mcp.json');
  writeFileSync(mcp, '{"mcpServers":{}}');
  return async (system, user) => {
    const out = execFileSync(
      claudeBin(),
      ['-p', '--output-format', 'json', '--model', model, '--strict-mcp-config', '--mcp-config', mcp, '--setting-sources', '', '--tools', '', '--system-prompt', `${system}\n\n${SCHEMA_HINT}`],
      { input: user, encoding: 'utf8', cwd: dir, maxBuffer: 20 * 1024 * 1024 },
    );
    const r = JSON.parse(out) as { result: string; usage: { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number } };
    const input = r.usage.input_tokens + (r.usage.cache_creation_input_tokens ?? 0) + (r.usage.cache_read_input_tokens ?? 0);
    return { result: extractJson(r.result), usage: { input_tokens: input, output_tokens: r.usage.output_tokens }, model: `${model} (claude-cli)` };
  };
}
