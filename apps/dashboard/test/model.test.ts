import { describe, expect, it } from 'vitest';
import { fmtK, headline, measuredRuns, headlineFromRuns, modelLabel, rulesAcrossAgents, rulesFollowed, taskDetails, pairByRule, pairByTask, runCost, costSummary, agentLabel, sortTimeline } from '../src/model.js';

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

describe('cost', () => {
  const base = { task_id: 'T04', agent: 'claude', tests_passed: true, finished_at: '2026-12-09T16:00:00Z', violations: 0 };
  it('uses the reported cost when present', () => {
    expect(runCost({ ...base, mode: 'meko', total_tokens: 1, input_tokens: 1_000_000, output_tokens: 0, cost_usd: '0.5' })).toEqual({ usd: 0.5, estimated: false });
  });
  it('estimates Claude runs at list price without cache discount', () => {
    expect(runCost({ ...base, mode: 'meko', total_tokens: 1, input_tokens: 1_000_000, output_tokens: 100_000, cost_usd: null })).toEqual({ usd: 3, estimated: true });
  });
  it('has no cost for Codex runs without a reported cost', () => {
    expect(runCost({ ...base, agent: 'codex', mode: 'meko', total_tokens: 1, input_tokens: 10, output_tokens: 1 })).toBeNull();
  });
  it('summarises the pilot', () => {
    const c = costSummary([
      { ...base, mode: 'baseline', total_tokens: 690287, input_tokens: 683029, output_tokens: 7258 },
      { ...base, mode: 'meko', total_tokens: 302637, input_tokens: 298476, output_tokens: 4161 },
    ]);
    expect(c.perRun.baseline).toBeCloseTo(1.4386, 3);
    expect(c.perRun.meko).toBeCloseTo(0.6386, 3);
    expect(c.savedPct).toBeCloseTo(55.6, 0);
    expect(c.estimated).toBe(true);
  });
});

describe('timeline', () => {
  it('labels agents and sorts oldest first', () => {
    expect(agentLabel('claude_code:onecontext')).toBe('Claude Code');
    expect(agentLabel('codex:onecontext')).toBe('Codex');
    const t = sortTimeline([
      { agent: 'codex', text: 'b', created_at: '2026-12-09T16:00:00Z', state: 'shared' },
      { agent: 'claude_code', text: 'a', created_at: '2026-12-09T15:00:00Z', state: 'learning' },
    ]);
    expect(t.map((e) => e.text)).toEqual(['a', 'b']);
  });
});

describe('measured runs', () => {
  const run = (mode: 'baseline' | 'meko', over: object) => ({ task_id: 'T04', mode, agent: 'claude', total_tokens: 100, tests_passed: true, finished_at: '', violations: 0, ...over });
  it('uses the pilot until both modes have an isolated run on the primary model', () => {
    const pilot = [run('baseline', {}), run('meko', {})];
    expect(measuredRuns([...pilot, run('baseline', { isolated: true, model: 'claude-sonnet-5-5' })])).toMatchObject({ isolated: false, runs: pilot });
  });
  it('switches to isolated primary-model runs and ignores other models', () => {
    const iso = [run('baseline', { isolated: true, model: 'claude-sonnet-5-5', total_tokens: 200 }), run('meko', { isolated: true, model: 'claude-sonnet-5-5', total_tokens: 100 })];
    const m = measuredRuns([run('baseline', {}), run('meko', { isolated: true, model: 'claude-haiku-5-5' }), ...iso]);
    expect(m).toEqual({ isolated: true, runs: iso });
    expect(headlineFromRuns(m.runs).tokenReductionPct).toBe(50);
  });
});

describe('rules across agents', () => {
  const run = (agent: string, model: string | null, mode: 'baseline' | 'meko', passed: number, over: object = {}) => ({ task_id: 'OF-T1', mode, agent, model, isolated: true, rules_checked: 5, rules_passed: passed, total_tokens: 1, tests_passed: true, finished_at: '', violations: 0, ...over });
  const runs = [
    run('codex', 'codex (default model)', 'meko', 5), run('codex', 'codex (default model)', 'baseline', 1),
    run('claude', 'claude-haiku-5-5', 'meko', 5), run('claude', 'claude-haiku-5-5', 'baseline', 1),
    run('claude', 'claude-sonnet-5-5', 'meko', 5), run('claude', 'claude-sonnet-5-5', 'baseline', 1),
  ];
  it('adds up every isolated run and lists the primary model first', () => {
    const r = rulesAcrossAgents([...runs, run('claude', null, 'meko', 0, { isolated: false }), run('codex', null, 'meko', 0, { rules_checked: null })]);
    expect(r.total).toEqual({ baseline: { passed: 3, checked: 15 }, meko: { passed: 15, checked: 15 } });
    expect(r.byAgent.map((a) => a.label)).toEqual(['Claude Sonnet 5.5', 'Claude Haiku 5.5', 'Codex']);
    expect(r.byAgent[2]!.rules.baseline).toEqual({ passed: 1, checked: 5 });
  });
  it('labels an unknown model with its own id', () => {
    expect(modelLabel('gpt-x')).toBe('gpt-x');
  });
});

describe('per task and rules followed', () => {
  const run = (task_id: string, mode: 'baseline' | 'meko', over: object) => ({ task_id, mode, agent: 'claude', total_tokens: 10, tests_passed: true, finished_at: '', violations: 0, cost_usd: 0.1, ...over });
  const runs = [run('OF-T1', 'baseline', { rules_checked: 2, rules_passed: 1 }), run('OF-T1', 'meko', { rules_checked: 2, rules_passed: 2, cost_usd: 0.3 }), run('T04', 'meko', { violations: 1 })];
  it('sums rule checks per mode, ignoring runs without checks', () => {
    expect(rulesFollowed(runs)).toEqual({ baseline: { passed: 1, checked: 2 }, meko: { passed: 2, checked: 2 } });
  });
  it('lists each task with both sides', () => {
    const [of, t04] = taskDetails(runs, { 'OF-T1': { title: 'Timeout', repo: 'unjs/ofetch' } });
    expect(of).toMatchObject({ task_id: 'OF-T1', repo: 'unjs/ofetch', meko: { runs: 1, cost: 0.3, rules: { passed: 2, checked: 2 } } });
    expect(t04).toMatchObject({ task_id: 'T04', baseline: { runs: 0, rules: null }, meko: { violations: 1 } });
  });
});
