import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createMemoryRepo } from '../src/memory-repo.js';

const setup = () => createApp(createMemoryRepo());
const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

async function newProject(app: ReturnType<typeof setup>, name = 'Demo'): Promise<{ id: string }> {
  const res = await app.request('/projects', json({ name }));
  return (await res.json()) as { id: string };
}

describe('projects', () => {
  it('creates and reads a project (happy path)', async () => {
    const app = setup();
    const res = await app.request('/projects', json({ name: 'Demo' }));
    expect(res.status).toBe(201);
    const p = (await res.json()) as { id: string; name: string; createdAt: string };
    expect(p.name).toBe('Demo');
    expect(p.createdAt).toMatch(/Z$/); // R04: UTC ISO 8601
    expect((await app.request(`/projects/${p.id}`)).status).toBe(200);
  });

  it('rejects invalid input with { code, message } (R01 + R02)', async () => {
    const res = await setup().request('/projects', json({ name: '' }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: 'VALIDATION_ERROR', message: expect.any(String) });
  });

  it('returns 404 as { code, message } for a missing project', async () => {
    const res = await setup().request('/projects/00000000-0000-4000-8000-000000000000');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ code: 'NOT_FOUND', message: 'project not found' });
  });

  it('soft deletes a project and its tasks (R03)', async () => {
    const app = setup();
    const p = await newProject(app);
    const t = (await (await app.request(`/projects/${p.id}/tasks`, json({ title: 'x' }))).json()) as { id: string };
    expect((await app.request(`/projects/${p.id}`, { method: 'DELETE' })).status).toBe(204);
    expect((await app.request(`/projects/${p.id}`)).status).toBe(404);
    expect((await app.request(`/tasks/${t.id}`)).status).toBe(404);
  });
});

describe('pagination (R05)', () => {
  it('pages with a cursor and caps limit at 50', async () => {
    let t = Date.parse('2026-12-09T00:00:00Z');
    const app = createApp(createMemoryRepo(() => new Date((t += 1000))));
    for (let i = 0; i < 5; i++) await newProject(app, `P${i}`);
    const first = (await (await app.request('/projects?limit=2')).json()) as { items: unknown[]; nextCursor: string };
    expect(first.items).toHaveLength(2);
    const second = (await (await app.request(`/projects?limit=2&cursor=${first.nextCursor}`)).json()) as { items: { name: string }[] };
    expect(second.items.map((p) => p.name)).toEqual(['P2', 'P3']);
    expect((await app.request('/projects?limit=51')).status).toBe(400);
  });

  it('rejects a malformed cursor', async () => {
    const res = await setup().request('/projects?cursor=bad');
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: 'INVALID_CURSOR' });
  });
});

describe('tasks', () => {
  it('creates, updates and deletes a task', async () => {
    const app = setup();
    const p = await newProject(app);
    const created = await app.request(`/projects/${p.id}/tasks`, json({ title: 'Write ADR', dueDate: '2027-01-16' }));
    expect(created.status).toBe(201);
    const t = (await created.json()) as { id: string; status: string };
    expect(t.status).toBe('todo');
    const upd = await app.request(`/tasks/${t.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'done' }), headers: { 'content-type': 'application/json' } });
    expect(((await upd.json()) as { status: string }).status).toBe('done');
    expect((await app.request(`/tasks/${t.id}`, { method: 'DELETE' })).status).toBe(204);
  });

  it('rejects an empty patch', async () => {
    const app = setup();
    const p = await newProject(app);
    const t = (await (await app.request(`/projects/${p.id}/tasks`, json({ title: 'x' }))).json()) as { id: string };
    const res = await app.request(`/tasks/${t.id}`, { method: 'PATCH', body: '{}', headers: { 'content-type': 'application/json' } });
    expect(res.status).toBe(400);
  });

  it('returns 422 when adding a task to a missing project', async () => {
    const res = await setup().request('/projects/00000000-0000-4000-8000-000000000000/tasks', json({ title: 'x' }));
    expect(res.status).toBe(422);
  });

  it('returns INVALID_JSON for a broken body', async () => {
    const res = await setup().request('/projects', { method: 'POST', body: '{', headers: { 'content-type': 'application/json' } });
    expect(await res.json()).toMatchObject({ code: 'INVALID_JSON' });
  });
});
