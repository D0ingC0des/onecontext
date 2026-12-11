import { describe, expect, it } from 'vitest';
import { testViolation, usageFromClaude, usageFromCodex, violationsFromEslint } from '../src/score.js';

describe('scoring', () => {
  it('maps project lint rules to rule ids and ignores others', () => {
    const v = violationsFromEslint([{ filePath: 'C:/wt/apps/taskapi/src/routes/x.ts', messages: [
      { ruleId: 'project/r03-soft-delete', line: 4, message: 'no delete' },
      { ruleId: '@typescript-eslint/no-explicit-any', line: 5, message: 'any' },
      { ruleId: 'no-console', line: 6, message: 'console' },
    ] }], 'C:/wt');
    expect(v.map((x) => x.rule_id)).toEqual(['R03', 'R07']);
    expect(v[0]?.file).toBe('apps/taskapi/src/routes/x.ts');
  });

  it('flags R08 when src changed without tests', () => {
    expect(testViolation(['apps/taskapi/src/routes/tasks.ts'])).toHaveLength(1);
    expect(testViolation(['apps/taskapi/src/routes/tasks.ts', 'apps/taskapi/test/api.test.ts'])).toHaveLength(0);
    expect(testViolation(['README.md'])).toHaveLength(0);
  });

  it('reads Claude Code usage keeping cache reads apart from fresh input', () => {
    const u = usageFromClaude(JSON.stringify({ result: 'done', total_cost_usd: 0.42, usage: { input_tokens: 10, cache_creation_input_tokens: 100, cache_read_input_tokens: 1000, output_tokens: 7 } }));
    expect(u).toEqual({ input_tokens: 110, cache_read_tokens: 1000, output_tokens: 7, cost_usd: 0.42, result: 'done' });
  });

  it('sums Codex turn usage from the event stream', () => {
    const s = 'noise\n{"type":"turn.completed","usage":{"input_tokens":100,"output_tokens":5,"reasoning_output_tokens":3}}\n{"type":"turn.completed","usage":{"input_tokens":50,"output_tokens":2}}';
    expect(usageFromCodex(s)).toEqual({ input_tokens: 150, output_tokens: 10 });
  });
});
