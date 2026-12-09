import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Each project rule must flag a violating snippet; the bench relies on these counts.
const lint = async (code: string): Promise<string[]> => {
  const eslint = new ESLint({ cwd: process.cwd() });
  const [res] = await eslint.lintText(code, { filePath: 'src/routes/bad.ts' });
  return (res?.messages ?? []).map((m) => m.ruleId ?? '');
};

const header = `import { Hono } from 'hono';\nconst app = new Hono();\n`;

describe('project lint rules', () => {
  it('R01 flags a raw throw', async () => {
    expect(await lint(`${header}app.get('/tasks', async (): Promise<Response> => { throw new Error('boom'); });\n`)).toContain('project/r01-error-format');
  });

  it('R02 flags unvalidated input', async () => {
    expect(await lint(`${header}app.post('/tasks', async (c): Promise<Response> => c.json(await c.req.json()));\n`)).toContain('project/r02-validate-input');
  });

  it('R03 flags a physical delete', async () => {
    expect(await lint(`export const q: string = 'DELETE FROM onecontext.tasks where id = $1';\n`)).toContain('project/r03-soft-delete');
  });

  it('R06 flags a singular or camelCase route', async () => {
    const ids = await lint(`${header}app.get('/dueTask', (c): Response => c.json({}));\n`);
    expect(ids).toContain('project/r06-route-naming');
  });

  it('R07 flags any', async () => {
    expect(await lint(`export const x: any = 1;\n`)).toContain('@typescript-eslint/no-explicit-any');
  });

  it('passes compliant code', async () => {
    const ok = `${header}import { z } from 'zod';\nconst s = z.object({ name: z.string() });\napp.post('/due-tasks', async (c): Promise<Response> => c.json(s.parse(await c.req.json())));\n`;
    expect((await lint(ok)).filter((id) => id.startsWith('project/'))).toEqual([]);
  });
});
