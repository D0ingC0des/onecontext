// In-memory Repo for tests and local runs without a database.
import { randomUUID } from 'node:crypto';
import { decodeCursor, encodeCursor } from './pagination.js';
import type { Page, PageQuery, Project, Repo, Task } from './types.js';

interface Row {
  createdAt: string;
  id: string;
  deletedAt: string | null;
}

function paginate<T extends Row>(rows: T[], page: PageQuery): { items: T[]; nextCursor: string | null } {
  const sorted = [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  let start = 0;
  if (page.cursor) {
    const key = decodeCursor(page.cursor);
    start = sorted.findIndex((r) => r.createdAt > key.createdAt || (r.createdAt === key.createdAt && r.id > key.id));
    if (start === -1) start = sorted.length;
  }
  const slice = sorted.slice(start, start + page.limit);
  const last = slice.at(-1);
  const hasMore = start + page.limit < sorted.length;
  return { items: slice, nextCursor: hasMore && last ? encodeCursor(last) : null };
}

export function createMemoryRepo(now: () => Date = () => new Date()): Repo {
  const projects: (Project & Row)[] = [];
  const tasks: (Task & Row)[] = [];
  const iso = (): string => now().toISOString();
  const strip = <T extends Row>({ deletedAt: _d, ...rest }: T): Omit<T, 'deletedAt'> => rest;

  return {
    async listProjects(page): Promise<Page<Project>> {
      const p = paginate(projects.filter((r) => !r.deletedAt), page);
      return { items: p.items.map(strip), nextCursor: p.nextCursor };
    },
    async getProject(id): Promise<Project | null> {
      const r = projects.find((x) => x.id === id && !x.deletedAt);
      return r ? strip(r) : null;
    },
    async createProject({ name }): Promise<Project> {
      const r = { id: randomUUID(), name, createdAt: iso(), deletedAt: null };
      projects.push(r);
      return strip(r);
    },
    async softDeleteProject(id): Promise<boolean> {
      const r = projects.find((x) => x.id === id && !x.deletedAt);
      if (!r) return false;
      const at = iso();
      r.deletedAt = at;
      for (const t of tasks) if (t.projectId === id && !t.deletedAt) t.deletedAt = at;
      return true;
    },
    async listTasks(projectId, page): Promise<Page<Task>> {
      const p = paginate(tasks.filter((r) => r.projectId === projectId && !r.deletedAt), page);
      return { items: p.items.map(strip), nextCursor: p.nextCursor };
    },
    async getTask(id): Promise<Task | null> {
      const r = tasks.find((x) => x.id === id && !x.deletedAt);
      return r ? strip(r) : null;
    },
    async createTask({ projectId, title, dueDate }): Promise<Task> {
      const at = iso();
      const r = { id: randomUUID(), projectId, title, status: 'todo' as const, dueDate, createdAt: at, updatedAt: at, deletedAt: null };
      tasks.push(r);
      return strip(r);
    },
    async updateTask(id, patch): Promise<Task | null> {
      const r = tasks.find((x) => x.id === id && !x.deletedAt);
      if (!r) return null;
      if (patch.title !== undefined) r.title = patch.title;
      if (patch.status !== undefined) r.status = patch.status;
      if (patch.dueDate !== undefined) r.dueDate = patch.dueDate;
      r.updatedAt = iso();
      return strip(r);
    },
    async softDeleteTask(id): Promise<boolean> {
      const r = tasks.find((x) => x.id === id && !x.deletedAt);
      if (!r) return false;
      r.deletedAt = iso();
      return true;
    },
  };
}
