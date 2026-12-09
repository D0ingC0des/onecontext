import { Hono } from 'hono';
import { ZodError } from 'zod';
import { ApiError, type ErrorBody } from './errors.js';
import { projectRoutes } from './routes/projects.js';
import { taskRoutes } from './routes/tasks.js';
import type { Repo } from './types.js';

export function createApp(repo: Repo): Hono {
  const app = new Hono();

  app.get('/health', (c): Response => c.json({ status: 'ok' }));
  app.route('/', projectRoutes(repo));
  app.route('/', taskRoutes(repo));

  // R01: one place turns every failure into { code, message }.
  app.onError((err, c): Response => {
    if (err instanceof ApiError) return c.json<ErrorBody>({ code: err.code, message: err.message }, err.status);
    if (err instanceof ZodError) {
      const first = err.issues[0];
      const where = first?.path.join('.') || 'body';
      return c.json<ErrorBody>({ code: 'VALIDATION_ERROR', message: `${where}: ${first?.message ?? 'invalid input'}` }, 400);
    }
    if (err instanceof SyntaxError) return c.json<ErrorBody>({ code: 'INVALID_JSON', message: 'request body is not valid JSON' }, 400);
    console.error(err);
    return c.json<ErrorBody>({ code: 'INTERNAL', message: 'unexpected error' }, 500);
  });

  app.notFound((c): Response => c.json<ErrorBody>({ code: 'ROUTE_NOT_FOUND', message: 'route not found' }, 404));

  return app;
}
