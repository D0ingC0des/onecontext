// Postgres Repo (Supabase, schema onecontext). R03: deletes are soft (deleted_at).
import postgres from 'postgres';
import { decodeCursor, encodeCursor } from './pagination.js';
import type { Page, PageQuery, Project, Repo, Task, TaskStatus } from './types.js';

interface ProjectRow { id: string; name: string; created_at: Date }
interface TaskRow {
  id: string; project_id: string; title: string; status: TaskStatus;
  due_date: string | null; created_at: Date; updated_at: Date;
}

const toProject = (r: ProjectRow): Project => ({ id: r.id, name: r.name, createdAt: r.created_at.toISOString() });
const toTask = (r: TaskRow): Task => ({
  id: r.id, projectId: r.project_id, title: r.title, status: r.status, dueDate: r.due_date,
  createdAt: r.created_at.toISOString(), updatedAt: r.updated_at.toISOString(),
});

function page<T extends { id: string; createdAt: string }>(rows: T[], limit: number): Page<T> {
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return { items, nextCursor: hasMore && last ? encodeCursor(last) : null };
}

export function createPgRepo(databaseUrl: string): Repo {
  const sql = postgres(databaseUrl, {
    prepare: false, // Supabase transaction pooler
    types: { date: { to: 1082, from: [1082], serialize: (v: string) => v, parse: (v: string) => v } },
  });

  const after = (q: PageQuery): { at: string; id: string } | null => (q.cursor ? (({ createdAt, id }) => ({ at: createdAt, id }))(decodeCursor(q.cursor)) : null);

  return {
    async listProjects(q): Promise<Page<Project>> {
      const c = after(q);
      const rows = await sql<ProjectRow[]>`
        select id, name, created_at from onecontext.projects
        where deleted_at is null ${c ? sql`and (created_at, id) > (${c.at}::timestamptz, ${c.id}::uuid)` : sql``}
        order by created_at, id limit ${q.limit + 1}`;
      return page(rows.map(toProject), q.limit);
    },
    async getProject(id): Promise<Project | null> {
      const [r] = await sql<ProjectRow[]>`select id, name, created_at from onecontext.projects where id = ${id} and deleted_at is null`;
      return r ? toProject(r) : null;
    },
    async createProject({ name }): Promise<Project> {
      const [r] = await sql<ProjectRow[]>`insert into onecontext.projects (name) values (${name}) returning id, name, created_at`;
      if (!r) throw new Error('insert returned no row');
      return toProject(r);
    },
    async softDeleteProject(id): Promise<boolean> {
      return sql.begin(async (tx) => {
        const res = await tx`update onecontext.projects set deleted_at = now() where id = ${id} and deleted_at is null`;
        if (res.count === 0) return false;
        await tx`update onecontext.tasks set deleted_at = now() where project_id = ${id} and deleted_at is null`;
        return true;
      });
    },
    async listTasks(projectId, q): Promise<Page<Task>> {
      const c = after(q);
      const rows = await sql<TaskRow[]>`
        select id, project_id, title, status, due_date, created_at, updated_at from onecontext.tasks
        where project_id = ${projectId} and deleted_at is null
        ${c ? sql`and (created_at, id) > (${c.at}::timestamptz, ${c.id}::uuid)` : sql``}
        order by created_at, id limit ${q.limit + 1}`;
      return page(rows.map(toTask), q.limit);
    },
    async getTask(id): Promise<Task | null> {
      const [r] = await sql<TaskRow[]>`select id, project_id, title, status, due_date, created_at, updated_at from onecontext.tasks where id = ${id} and deleted_at is null`;
      return r ? toTask(r) : null;
    },
    async createTask({ projectId, title, dueDate }): Promise<Task> {
      const [r] = await sql<TaskRow[]>`
        insert into onecontext.tasks (project_id, title, due_date) values (${projectId}, ${title}, ${dueDate})
        returning id, project_id, title, status, due_date, created_at, updated_at`;
      if (!r) throw new Error('insert returned no row');
      return toTask(r);
    },
    async updateTask(id, patch): Promise<Task | null> {
      const [r] = await sql<TaskRow[]>`
        update onecontext.tasks set
          title = coalesce(${patch.title ?? null}, title),
          status = coalesce(${patch.status ?? null}, status),
          due_date = case when ${patch.dueDate !== undefined} then ${patch.dueDate ?? null}::date else due_date end,
          updated_at = now()
        where id = ${id} and deleted_at is null
        returning id, project_id, title, status, due_date, created_at, updated_at`;
      return r ? toTask(r) : null;
    },
    async softDeleteTask(id): Promise<boolean> {
      const res = await sql`update onecontext.tasks set deleted_at = now() where id = ${id} and deleted_at is null`;
      return res.count > 0;
    },
  };
}
