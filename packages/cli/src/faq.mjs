// Builds context/FAQ.md from the STYLE_GUIDE.md rules table, so the FAQ never drifts from the guide.
// Meko scores a search higher when a section title matches the agent's question, so each rule's "Question" column
// becomes a section heading with the rule as its answer. Rules without a question are skipped.

const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

/** @returns {string | null} the FAQ markdown, or null when the guide has no "Question" column. */
export function faqFromStyleGuide(guide) {
  const lines = guide.split(/\r?\n/);
  const head = lines.findIndex((l) => l.trim().startsWith('|') && cells(l).includes('Question'));
  if (head < 0) return null;
  const cols = cells(lines[head]);
  const at = (name) => cols.indexOf(name);
  // A short title: Meko prefixes every chunk with it, and extra words dilute the match with the question.
  const out = ['# Team FAQ', '', 'Generated from STYLE_GUIDE.md by the upload script; edit the guide, not this file.', ''];
  for (const line of lines.slice(head + 2)) {
    if (!line.trim().startsWith('|')) break;
    const row = cells(line);
    const question = row[at('Question')];
    if (!question) continue;
    const ref = [row[at('Id')], at('ADR') >= 0 ? `(${row[at('ADR')]})` : ''].filter(Boolean).join(' ');
    out.push(`## ${question}`, `${ref}: ${row[at('Rule')]}`, '');
  }
  return out.join('\n');
}
