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

const REPO = 'https://github.com/D0ingC0des/onecontext';

export function App({ initial }: { initial: Summary }): ReactElement {
  const [data, setData] = useState<Summary>(initial);

  // The page ships prerendered with a build-time snapshot; this only refreshes it with newer runs.
  useEffect(() => {
    fetch('/api/summary')
      .then(async (r) => (r.ok ? ((await r.json()) as Summary) : null))
      .then((d) => { if (d && d.runs.length) setData(d); })
      .catch(() => undefined);
  }, []);

  const h = headline(data.byMode);
  const tasks = pairByTask(data.byTask).map((t) => ({ key: t.task_id, label: `${t.task_id} · ${t.title}`, baseline: t.baseline, meko: t.meko }));
  const rules = pairByRule(data.byRule).map((r) => ({ key: r.rule_id, label: r.rule_id, baseline: r.baseline, meko: r.meko }));
  const pilot = h.runs < 20;

  return (
    <main className="page">
      <header>
        <p className="eyebrow">OneContext · ContextCon 2027, theme 1: One Memory, Every Coding Agent</p>
        <h1>OneContext: one shared memory for Claude Code and Codex</h1>
        <p className="lede">
          Coding agents forget your team's rules between sessions, and each tool keeps its own notes. OneContext puts the style
          guide, the architecture decisions and every correction into one <strong>Meko</strong> datapack that Claude Code, Codex
          and a PR review agent all read and write. This page measures what that changes: the same tasks, run with and without
          the shared memory.
        </p>
        <div className="ctas">
          <a className="btn btn-primary" href={REPO}>View the code on GitHub</a>
          <a className="btn" href="#how-it-works">How it works</a>
          <a className="btn" href="#results">See the results</a>
        </div>
        {pilot && <p className="banner">Pilot data: {h.runs} run(s) so far. The full benchmark (10 tasks × 2 modes × 2 agents) runs in January.</p>}
      </header>

      <section id="how-it-works" className="card anchor">
        <h2>How it works</h2>
        <ol className="steps">
          <li><strong>One memory.</strong> The team's style guide, API conventions and eight architecture decisions live in a Meko knowledge base. Decisions and corrections made in any session are saved as shared memories.</li>
          <li><strong>Every agent reads it.</strong> Claude Code and Codex call Meko's context search before writing code, so a rule taught to one agent is known by the other in the next session.</li>
          <li><strong>Reviews cite it.</strong> A review agent checks each pull request against that memory and quotes the rule it found, then learns from the fixes that get merged.</li>
        </ol>
        <p className="muted">Benchmark method: each run starts from a fresh git worktree. <strong>Without Meko</strong>, each tool only has its own partial notes file. <strong>With Meko</strong>, both read the same datapack. Runs are scored by the project's lint rules, its tests and the agent's own token report.</p>
      </section>

      <h2 id="results" className="section-title anchor">Results</h2>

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

      <section className="card cta-end">
        <h2>Try it on your own repo</h2>
        <p>Point Claude Code and Codex at one Meko datapack, upload your conventions, and let every agent start from what the team already decided.</p>
        <a className="btn btn-primary" href={`${REPO}#readme`}>Read the setup guide</a>
      </section>

      <footer className="footer">
        <div className="author">
          <img src="/inovatech-wolf.png" width="40" height="40" alt="InovaTech Web IA wolf mascot" loading="lazy" />
          <div>
            <div>Built by <a href="https://inovatechwebia.com.br" rel="author">InovaTech Web IA</a> (William Rodrigo Vaz Nunes)</div>
            <div className="author-links muted">
              <a href="https://inovatechwebia.com.br">Website</a>
              <a href="https://www.linkedin.com/company/inovatech-web-ia">LinkedIn</a>
              <a href="https://www.instagram.com/inovatechwebia">Instagram</a>
              <a href={REPO}>GitHub</a>
            </div>
          </div>
        </div>
        <p className="muted">
          Source and benchmark method: <a href={REPO}>github.com/D0ingC0des/onecontext</a> (packages/bench). Built for ContextCon 2027 with Meko by YugabyteDB.
        </p>
      </footer>
    </main>
  );
}
