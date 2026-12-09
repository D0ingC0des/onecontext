import { Hono } from 'hono';
import { z } from 'zod';
import { ApiError, notFound } from '../errors.js';
import { pageQuerySchema } from '../pagination.js';
import type { Repo } from '../types.js';

// R02: every input is validated with zod at the boundary.
const createProjectSchema = z.object({ name: z.string().trim().min(1).max(120) });
const idSchema = z.object({ id: z.uuid() });
const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  dueDate: z.iso.date().nullable().default(null),
});

export function projectRoutes(repo: Repo): Hono {
  const app = new Hono();

  app.get('/projects', async (c): Promise<Response> => {
    const q = pageQuerySchema.parse(c.req.query());
    return c.json(await repo.listProjects({ cursor: q.cursor ?? null, limit: q.limit }));
  });

  app.post('/projects', async (c): Promise<Response> => {
    const body = createProjectSchema.parse(await c.req.json());
    return c.json(await repo.createProject(body), 201);
  });

  app.get('/projects/:id', async (c): Promise<Response> => {
    const { id } = idSchema.parse(c.req.param());
    const project = await repo.getProject(id);
    if (!project) throw notFound('project');
    return c.json(project);
  });

  app.delete('/projects/:id', async (c): Promise<Response> => {
    const { id } = idSchema.parse(c.req.param());
    if (!(await repo.softDeleteProject(id))) throw notFound('project');
    return c.body(null, 204);
  });

  app.get('/projects/:id/tasks', async (c): Promise<Response> => {
    const { id } = idSchema.parse(c.req.param());
    const q = pageQuerySchema.parse(c.req.query());
    if (!(await repo.getProject(id))) throw notFound('project');
    return c.json(await repo.listTasks(id, { cursor: q.cursor ?? null, limit: q.limit }));
  });

  app.post('/projects/:id/tasks', async (c): Promise<Response> => {
    const { id } = idSchema.parse(c.req.param());
    const body = createTaskSchema.parse(await c.req.json());
    if (!(await repo.getProject(id))) throw new ApiError(422, 'PROJECT_NOT_FOUND', 'cannot add a task to a missing project');
    return c.json(await repo.createTask({ projectId: id, ...body }), 201);
  });

  return app;
}
