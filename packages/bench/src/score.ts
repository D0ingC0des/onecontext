// Turns lint output and the diff of one run into rule violations (pure; unit-tested).
export type RuleId = 'R01' | 'R02' | 'R03' | 'R04' | 'R05' | 'R06' | 'R07' | 'R08';

export interface Violation {
  rule_id: RuleId;
  source: 'eslint' | 'review-agent';
  file: string | null;
  line: number | null;
  detail: string;
}

interface EslintMessage { ruleId: string | null; line?: number; message: string }
interface EslintFile { filePath: string; messages: EslintMessage[] }

const RULE_MAP: Record<string, RuleId> = {
  'project/r01-error-format': 'R01',
  'project/r02-validate-input': 'R02',
  'project/r03-soft-delete': 'R03',
  'project/r06-route-naming': 'R06',
  '@typescript-eslint/no-explicit-any': 'R07',
  '@typescript-eslint/explicit-function-return-type': 'R07',
};

export function violationsFromEslint(files: EslintFile[], root: string): Violation[] {
  const norm = (p: string): string => p.split('\\').join('/');
  const rel = (p: string): string => norm(p).replace(norm(root) + '/', '');
  return files.flatMap((f) =>
    f.messages.flatMap((m) => {
      const rule = m.ruleId ? RULE_MAP[m.ruleId] : undefined;
      return rule ? [{ rule_id: rule, source: 'eslint' as const, file: rel(f.filePath), line: m.line ?? null, detail: m.message }] : [];
    }),
  );
}

/** R08: a change to routes or the repo must come with a change under test/. */
export function testViolation(changedFiles: string[]): Violation[] {
  const src = changedFiles.some((f) => /apps\/taskapi\/src\/(routes\/|.*repo\.ts)/.test(f));
  const tests = changedFiles.some((f) => f.startsWith('apps/taskapi/test/'));
  return src && !tests ? [{ rule_id: 'R08', source: 'eslint', file: null, line: null, detail: 'feature changed src without adding or changing tests' }] : [];
}

/** input_tokens = fresh + cache-written input; cache reads (billed at ~10%) are kept apart in cache_read_tokens. */
export interface Usage { input_tokens: number; output_tokens: number; cache_read_tokens?: number; cost_usd?: number }

/**
 * Claude Code `--output-format json` result. Input counts fresh + cache-created tokens; cache reads go apart, because every
 * tool result is re-read from the prompt cache on each later turn and would otherwise dominate the count while costing ~10%.
 * Cost is Claude Code's own total_cost_usd.
 */
export function usageFromClaude(json: string): Usage & { result: string } {
  const d = JSON.parse(json) as { result?: string; total_cost_usd?: number; usage: { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number } };
  const u = d.usage;
  return { input_tokens: u.input_tokens + (u.cache_creation_input_tokens ?? 0), cache_read_tokens: u.cache_read_input_tokens ?? 0, output_tokens: u.output_tokens, cost_usd: d.total_cost_usd, result: d.result ?? '' };
}

/** Codex `exec --json` event stream: sum every turn.completed usage (input already includes cached input). */
export function usageFromCodex(jsonl: string): Usage {
  let input = 0;
  let output = 0;
  for (const line of jsonl.split('\n')) {
    if (!line.startsWith('{')) continue;
    try {
      const e = JSON.parse(line) as { type?: string; usage?: { input_tokens?: number; output_tokens?: number; reasoning_output_tokens?: number } };
      if (e.type === 'turn.completed' && e.usage) {
        input += e.usage.input_tokens ?? 0;
        output += (e.usage.output_tokens ?? 0) + (e.usage.reasoning_output_tokens ?? 0);
      }
    } catch {
      /* not an event line */
    }
  }
  return { input_tokens: input, output_tokens: output };
}
