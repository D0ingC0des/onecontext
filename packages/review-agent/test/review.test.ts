import { describe, expect, it } from 'vitest';
import { buildQuery, buildUserPrompt, changedFiles, formatComment, missingTestsViolation, review } from '../src/review.js';
import type { ReviewDeps } from '../src/review.js';
import type { ContextSearchResult } from '@onecontext/meko-client';

const DIFF = `diff --git a/apps/taskapi/src/routes/tasks.ts b/apps/taskapi/src/routes/tasks.ts
--- a/apps/taskapi/src/routes/tasks.ts
+++ b/apps/taskapi/src/routes/tasks.ts
@@ -1,3 +1,6 @@
+app.delete('/tasks/:id', async (c) => {
+  await sql\`DELETE FROM onecontext.tasks where id = \${c.req.param('id')}\`;
+  throw new Error('done');
+});
`;

const DIFF_WITH_TEST = `${DIFF}diff --git a/apps/taskapi/test/api.test.ts b/apps/taskapi/test/api.test.ts
--- a/apps/taskapi/test/api.test.ts
+++ b/apps/taskapi/test/api.test.ts
@@ -1,1 +1,2 @@
+it('deletes a task', async () => {});
`;

const ctx: ContextSearchResult = {
  memory: [{ id: 'm1', memory: 'ADR-001 (TaskAPI): API errors must always be { code, message }' }],
  knowledge_base: [{ id: 'k1', chunk_text: 'ADR-003: Soft delete only. Rows are never physically deleted.' }],
  conversation: [],
};

const deps = (violations: unknown[]): ReviewDeps & { prompts: string[] } => {
  const prompts: string[] = [];
  return {
    prompts,
    search: async (q) => { prompts.push(q); return ctx; },
    llm: async (_s, user) => {
      prompts.push(user);
      return { result: { verdict: 'approve', summary: 'Checked against team standards.', violations: violations as never }, usage: { input_tokens: 100, output_tokens: 20 }, model: 'claude-sonnet-5-5' };
    },
  };
};

describe('query building', () => {
  it('lists changed files and the topics the diff touches', () => {
    expect(changedFiles(DIFF)).toEqual(['apps/taskapi/src/routes/tasks.ts']);
    const q = buildQuery(DIFF);
    expect(q).toContain('error format');
    expect(q).toContain('deletes');
    expect(q).toContain('tests per feature');
  });

  it('puts team memory and knowledge in the prompt', () => {
    const p = buildUserPrompt(DIFF, ctx);
    expect(p).toContain('[memory m1] ADR-001');
    expect(p).toContain('ADR-003: Soft delete only');
    expect(p).toContain('DELETE FROM');
  });
});

describe('review', () => {
  it('derives the verdict from violations, not from the model text', async () => {
    const out = await review(DIFF, deps([{ rule_id: 'R03', file: 'apps/taskapi/src/routes/tasks.ts', line: 2, detail: 'physical DELETE', memory_ref: 'ADR-003' }]));
    expect(out.verdict).toBe('request_changes');
    expect(out.memoriesUsed.map((m) => m.id)).toEqual(['k1', 'm1']);
  });

  it('drops violations of rules that do not exist', async () => {
    const out = await review(DIFF_WITH_TEST, deps([{ rule_id: 'R99', file: 'x', line: null, detail: 'made up', memory_ref: '-' }]));
    expect(out.violations).toEqual([]);
    expect(out.verdict).toBe('approve');
  });

  it('formats a PR comment that cites the source memory', async () => {
    const out = await review(DIFF, deps([{ rule_id: 'R01', file: 'apps/taskapi/src/routes/tasks.ts', line: 3, detail: 'raw throw | not ApiError', memory_ref: 'ADR-001' }]));
    const c = formatComment(out);
    expect(c).toContain('<!-- onecontext-review -->');
    expect(c).toContain('| R01 | `apps/taskapi/src/routes/tasks.ts:3` | raw throw \\| not ApiError | ADR-001 |');
    expect(c).toContain('120 tokens');
  });
});

describe('claude-cli output', async () => {
  const { extractJson } = await import('../src/claude-cli-llm.js');
  it('extracts JSON even inside a code fence', () => {
    expect(extractJson('```json\n{"verdict":"approve","summary":"ok","violations":[]}\n```').verdict).toBe('approve');
  });
  it('fails clearly when there is no JSON', () => {
    expect(() => extractJson('sorry')).toThrow('no JSON');
  });
});

describe('R08 (tests per feature)', () => {
  it('flags a new route with no test change, even when the model misses it', async () => {
    const out = await review(DIFF, deps([]));
    expect(out.verdict).toBe('request_changes');
    expect(out.violations).toEqual([expect.objectContaining({ rule_id: 'R08', file: 'apps/taskapi/src/routes/tasks.ts', memory_ref: 'ADR-008' })]);
  });

  it('does not flag when the diff also changes apps/taskapi/test', () => {
    expect(missingTestsViolation(DIFF_WITH_TEST)).toBeNull();
  });

  it('does not flag a change that adds no route', () => {
    const diff = DIFF.replace("+app.delete('/tasks/:id', async (c) => {", "+const x = async (c) => {");
    expect(missingTestsViolation(diff)).toBeNull();
  });

  it('does not duplicate an R08 the model already reported', async () => {
    const out = await review(DIFF, deps([{ rule_id: 'R08', file: 'apps/taskapi/src/routes/tasks.ts', line: 1, detail: 'no test', memory_ref: 'ADR-008' }]));
    expect(out.violations.filter((v) => v.rule_id === 'R08')).toHaveLength(1);
  });
});
