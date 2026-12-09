import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { createMemoryRepo } from './memory-repo.js';
import { createPgRepo } from './pg-repo.js';

const url = process.env.DATABASE_URL;
const repo = url ? createPgRepo(url) : createMemoryRepo();
const port = Number(process.env.PORT ?? 8787);

serve({ fetch: createApp(repo).fetch, port });
console.log(`taskapi on http://localhost:${port} (${url ? 'postgres' : 'memory'})`);
