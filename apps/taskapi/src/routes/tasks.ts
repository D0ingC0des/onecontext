import { Hono } from 'hono';
import { z } from 'zod';
import { notFound } from '../errors.js';
import type { Repo } from '../types.js';

const idSchema = z.object({ id: z.uuid() });
const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    status: z.enum(['todo', 'doing', 'done']).optional(),
    dueDate: z.iso.date().nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'at least one field is required' });

export function taskRoutes(repo: Repo): Hono {
  const app = new Hono();

  app.get('/tasks/:id', async (c): Promise<Response> => {
    const { id } = idSchema.parse(c.req.param());
    const task = await repo.getTask(id);
    if (!task) throw notFound('task');
    return c.json(task);
  });

  app.patch('/tasks/:id', async (c): Promise<Response> => {
    const { id } = idSchema.parse(c.req.param());
    const patch = updateTaskSchema.parse(await c.req.json());
    const task = await repo.updateTask(id, patch);
    if (!task) throw notFound('task');
    return c.json(task);
  });

  app.delete('/tasks/:id', async (c): Promise<Response> => {
    const { id } = idSchema.parse(c.req.param());
    if (!(await repo.softDeleteTask(id))) throw notFound('task');
    return c.body(null, 204);
  });

  return app;
}
