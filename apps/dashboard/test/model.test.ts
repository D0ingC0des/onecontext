import { describe, expect, it } from 'vitest';
import { fmtK, headline, pairByRule, pairByTask } from '../src/model.js';

describe('dashboard model', () => {
  it('weights averages by run count and computes the token reduction', () => {
    const h = headline([
      { mode: 'baseline', agent: 'claude', runs: 1, avg_tokens: 600, avg_violations: 2, pct_tests_passed: 100 },
      { mode: 'baseline', agent: 'codex', runs: 3, avg_tokens: 200, avg_violations: 0, pct_tests_passed: 0 },
      { mode: 'meko', agent: 'claude', runs: 4, avg_tokens: 150, avg_violations: 0, pct_tests_passed: 100 },
    ]);
    expect(h.runs).toBe(8);
    expect(h.tokens.baseline).toBe(300);
    expect(h.tokenReductionPct).toBe(50);
    expect(h.violations.baseline).toBe(0.5);
    expect(h.testsPassedPct.baseline).toBe(25);
  });

  it('returns nulls when a mode has no runs', () => {
    const h = headline([{ mode: 'baseline', agent: 'claude', runs: 1, avg_tokens: 10, avg_violations: 0, pct_tests_passed: 100 }]);
    expect(h.tokens.meko).toBeNull();
    expect(h.tokenReductionPct).toBeNull();
  });

  it('pairs modes per task and per rule', () => {
    expect(pairByTask([
      { task_id: 'T02', title: 'b', mode: 'meko', avg_tokens: 5, runs: 1 },
      { task_id: 'T01', title: 'a', mode: 'baseline', avg_tokens: 9, runs: 1 },
    ]).map((r) => [r.task_id, r.baseline, r.meko])).toEqual([['T01', 9, null], ['T02', null, 5]]);
    const rules = pairByRule([{ rule_id: 'R03', mode: 'baseline', violations: 4 }]);
    expect(rules).toHaveLength(8);
    expect(rules.find((r) => r.rule_id === 'R03')).toEqual({ rule_id: 'R03', baseline: 4, meko: 0 });
  });

  it('formats token counts compactly', () => {
    expect(fmtK(690287)).toBe('690k');
    expect(fmtK(3200)).toBe('3.2k');
    expect(fmtK(null)).toBe('–');
  });
});
