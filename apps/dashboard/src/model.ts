// Pure helpers that turn the API payload into what the page shows (unit-tested).
export type Mode = 'baseline' | 'meko';

export interface ModeRow { mode: Mode; agent: string; runs: number; avg_tokens: number; avg_violations: number; pct_tests_passed: number }
export interface TaskRow { task_id: string; title: string; mode: Mode; avg_tokens: number; runs: number }
export interface RuleRow { rule_id: string; mode: Mode; violations: number }
export interface RunRow { task_id: string; mode: Mode; agent: string; total_tokens: number; tests_passed: boolean; finished_at: string; violations: number }
export interface Summary { byMode: ModeRow[]; byTask: TaskRow[]; byRule: RuleRow[]; runs: RunRow[] }

export interface Headline {
  runs: number;
  tokens: Record<Mode, number | null>;
  tokenReductionPct: number | null;
  violations: Record<Mode, number | null>;
  testsPassedPct: Record<Mode, number | null>;
}

/** Run-weighted averages across agents, per mode. */
export function headline(rows: ModeRow[]): Headline {
  const agg = (mode: Mode, pick: (r: ModeRow) => number): number | null => {
    const rs = rows.filter((r) => r.mode === mode);
    const n = rs.reduce((a, r) => a + r.runs, 0);
    return n ? rs.reduce((a, r) => a + pick(r) * r.runs, 0) / n : null;
  };
  const tokens = { baseline: agg('baseline', (r) => r.avg_tokens), meko: agg('meko', (r) => r.avg_tokens) };
  return {
    runs: rows.reduce((a, r) => a + r.runs, 0),
    tokens,
    tokenReductionPct: tokens.baseline && tokens.meko !== null ? (1 - tokens.meko / tokens.baseline) * 100 : null,
    violations: { baseline: agg('baseline', (r) => r.avg_violations), meko: agg('meko', (r) => r.avg_violations) },
    testsPassedPct: { baseline: agg('baseline', (r) => r.pct_tests_passed), meko: agg('meko', (r) => r.pct_tests_passed) },
  };
}

/** One row per task with both modes side by side, in task order. */
export function pairByTask(rows: TaskRow[]): { task_id: string; title: string; baseline: number | null; meko: number | null }[] {
  const map = new Map<string, { task_id: string; title: string; baseline: number | null; meko: number | null }>();
  for (const r of rows) {
    const e = map.get(r.task_id) ?? { task_id: r.task_id, title: r.title, baseline: null, meko: null };
    e[r.mode] = r.avg_tokens;
    map.set(r.task_id, e);
  }
  return [...map.values()].sort((a, b) => a.task_id.localeCompare(b.task_id));
}

export const RULES = ['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08'] as const;

export function pairByRule(rows: RuleRow[]): { rule_id: string; baseline: number; meko: number }[] {
  return RULES.map((id) => ({
    rule_id: id,
    baseline: rows.find((r) => r.rule_id === id && r.mode === 'baseline')?.violations ?? 0,
    meko: rows.find((r) => r.rule_id === id && r.mode === 'meko')?.violations ?? 0,
  }));
}

export const fmtInt = (n: number | null): string => (n === null ? '–' : Math.round(n).toLocaleString('en-US'));
export const fmtK = (n: number | null): string => (n === null ? '–' : n >= 1000 ? `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1)}k` : String(Math.round(n)));
