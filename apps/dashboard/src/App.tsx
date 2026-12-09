import { useEffect, useState, type ReactElement } from 'react';
import { fmtInt, fmtK, headline, pairByRule, pairByTask, type Mode, type Summary } from './model.js';

const MODE_LABEL: Record<Mode, string> = { baseline: 'Without Meko', meko: 'With Meko' };

function Legend(): ReactElement {
  return (
    <div className="legend" aria-hidden="true">
      {(['baseline', 'meko'] as Mode[]).map((m) => (
        <span key={m} className="legend-item"><span className={`swatch swatch-${m}`} />{MODE_LABEL[m]}</span>
      ))}
    </div>
  );
}

interface Pair { key: string; label: string; baseline: number | null; meko: number | null }

/** Horizontal paired bars on one shared scale; each bar has a hover tooltip and a direct value label. */
function PairedBars({ rows, format, unit }: { rows: Pair[]; format: (n: number | null) => string; unit: string }): ReactElement {
  const max = Math.max(1, ...rows.flatMap((r) => [r.baseline ?? 0, r.meko ?? 0]));
  return (
    <div className="bars" role="list">
      {rows.map((r) => (
        <div key={r.key} className="bar-group" role="listitem">
          <div className="bar-label">{r.label}</div>
          <div className="bar-pair">
            {(['baseline', 'meko'] as Mode[]).map((m) => {
              const v = r[m];
              return (
                <div key={m} className="bar-row" tabIndex={0} aria-label={`${r.label}, ${MODE_LABEL[m]}: ${v === null ? 'no runs' : `${format(v)} ${unit}`}`}>
                  <div className={`bar bar-${m}`} style={{ width: v ? `${(v / max) * 100}%` : '0' }} />
                  <span className="bar-value">{v === null ? 'no runs yet' : format(v)}</span>
                  <span className="tooltip" role="tooltip">{MODE_LABEL[m]}: {v === null ? 'no runs yet' : `${format(v)} ${unit}`}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }): ReactElement {
  return (
    <div className="tile">
      <div className="tile-label">{label}</div>
      <div className="tile-value">{value}</div>
      {note && <div className="tile-note">{note}</div>}
    </div>
  );
}

export function App(): ReactElement {
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/summary')
      .then(async (r) => (r.ok ? ((await r.json()) as Summary) : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <main className="page"><p className="error">Could not load results ({error}).</p></main>;
  if (!data) return <main className="page"><p className="muted">Loading results…</p></main>;

  const h = headline(data.byMode);
  const tasks = pairByTask(data.byTask).map((t) => ({ key: t.task_id, label: `${t.task_id} · ${t.title}`, baseline: t.baseline, meko: t.meko }));
  const rules = pairByRule(data.byRule).map((r) => ({ key: r.rule_id, label: r.rule_id, baseline: r.baseline, meko: r.meko }));
  const pilot = h.runs < 20;

  return (
    <main className="page">
      <header>
        <p className="eyebrow">OneContext · ContextCon theme 1</p>
        <h1>Same tasks, with and without a shared team memory</h1>
        <p className="lede">
          Claude Code and Codex implement the same features in a clean copy of the repo. <strong>Without Meko</strong>, each tool
          only has its own partial notes file. <strong>With Meko</strong>, both read the team's standards and decisions from one
          datapack. Each run is scored by lint rules, tests and the agent's own token report.
        </p>
        {pilot && <p className="banner">Pilot data: {h.runs} run(s) so far. The full benchmark (10 tasks × 2 modes × 2 agents) runs in January.</p>}
      </header>

      <section className="tiles" aria-label="Headline results">
        <Tile label="Fewer tokens with Meko" value={h.tokenReductionPct === null ? '–' : `${Math.round(h.tokenReductionPct)}%`} note={`${fmtK(h.tokens.meko)} vs ${fmtK(h.tokens.baseline)} per task`} />
        <Tile label="Rule violations per run" value={`${h.violations.meko?.toFixed(1) ?? '–'} vs ${h.violations.baseline?.toFixed(1) ?? '–'}`} note="with Meko vs without" />
        <Tile label="Runs with passing tests" value={`${fmtInt(h.testsPassedPct.meko)}% vs ${fmtInt(h.testsPassedPct.baseline)}%`} note="with Meko vs without" />
        <Tile label="Runs" value={fmtInt(h.runs)} note="each in a fresh git worktree" />
      </section>

      <section className="card">
        <div className="card-head"><h2>Tokens per task</h2><Legend /></div>
        <p className="muted">Average total tokens per run (input, including cache, plus output). Lower is better.</p>
        <PairedBars rows={tasks} format={fmtK} unit="tokens" />
      </section>

      <section className="card">
        <div className="card-head"><h2>Rule violations</h2><Legend /></div>
        <p className="muted">Total violations found by the project lint rules and the missing-test check, across all runs.</p>
        <PairedBars rows={rules} format={(n) => fmtInt(n)} unit="violations" />
      </section>

      <section className="card">
        <h2>Runs</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Task</th><th>Agent</th><th>Mode</th><th className="num">Tokens</th><th className="num">Violations</th><th>Tests</th><th>Finished (UTC)</th></tr></thead>
            <tbody>
              {data.runs.map((r, i) => (
                <tr key={i}>
                  <td>{r.task_id}</td><td>{r.agent}</td><td>{MODE_LABEL[r.mode]}</td>
                  <td className="num">{fmtInt(r.total_tokens)}</td><td className="num">{r.violations}</td>
                  <td>{r.tests_passed ? 'pass' : 'fail'}</td><td>{r.finished_at.slice(0, 16).replace('T', ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="muted">
        Source and method: <a href="https://github.com/D0ingC0des/onecontext">github.com/D0ingC0des/onecontext</a> (packages/bench).
      </footer>
    </main>
  );
}
