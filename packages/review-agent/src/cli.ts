// Usage: pnpm review --pr <number>   (in CI)    |   pnpm review --diff <file> [--dry]   (local)
// REVIEW_LLM=claude-cli runs the model through Claude Code headless instead of the API.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { MekoClient } from '@onecontext/meko-client';
import { claudeCliLlm } from './claude-cli-llm.js';
import { claudeLlm } from './llm.js';
import { COMMENT_MARKER, formatComment, review } from './review.js';

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const need = (k: string): string => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is required`);
  return v;
};

const pr = arg('pr');
const diffFile = arg('diff');
const dry = process.argv.includes('--dry');
const diff = diffFile ? readFileSync(diffFile, 'utf8') : execFileSync('gh', ['pr', 'diff', pr ?? ''], { encoding: 'utf8' });

const meko = await MekoClient.connect({ apiKey: need('MEKO_API_KEY'), datapackId: need('MEKO_DATAPACK_ID'), agentId: 'review_agent:onecontext' });
try {
  const conv = await meko.conversationCreate(pr ? `review PR #${pr}` : 'review local diff');
  const out = await review(diff, { search: (q) => meko.contextSearch(conv, q, 6), llm: process.env.REVIEW_LLM === 'claude-cli' ? claudeCliLlm() : claudeLlm(need('ANTHROPIC_API_KEY')) });
  const body = formatComment(out);

  await meko.trackTokenUsage(conv, { name: 'pr_review', input_tokens: out.usage.input_tokens, output_tokens: out.usage.output_tokens, model: out.model });
  await meko.artifactPut(conv, `review-${pr ?? 'local'}.md`, body);

  if (dry || !pr) {
    console.log(body);
  } else {
    // Edit the previous review comment instead of stacking new ones.
    const comments = JSON.parse(execFileSync('gh', ['api', `repos/{owner}/{repo}/issues/${pr}/comments`], { encoding: 'utf8' })) as { id: number; body: string }[];
    const prev = comments.find((c) => c.body.includes(COMMENT_MARKER));
    if (prev) execFileSync('gh', ['api', '-X', 'PATCH', `repos/{owner}/{repo}/issues/comments/${prev.id}`, '-f', `body=${body}`]);
    else execFileSync('gh', ['pr', 'comment', pr, '--body', body]);
    console.log(`review posted on PR #${pr}: ${out.verdict}, ${out.violations.length} violation(s)`);
  }
  console.log(JSON.stringify({ verdict: out.verdict, violations: out.violations.length, tokens: out.usage, quota: meko.quotaSnapshot() }));
  if (out.verdict === 'request_changes' && process.env.REVIEW_FAIL_ON_VIOLATION === '1') process.exitCode = 1;
} finally {
  await meko.close();
}
