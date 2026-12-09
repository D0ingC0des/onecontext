// R04: timestamps are UTC and exposed as ISO 8601 strings.
export type TaskStatus = 'todo' | 'doing' | 'done';

export interface Project {
  id: string;
  name: string;
  createdAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface PageQuery {
  cursor: string | null;
  limit: number;
}

export interface Repo {
  listProjects(page: PageQuery): Promise<Page<Project>>;
  getProject(id: string): Promise<Project | null>;
  createProject(input: { name: string }): Promise<Project>;
  softDeleteProject(id: string): Promise<boolean>;
  listTasks(projectId: string, page: PageQuery): Promise<Page<Task>>;
  getTask(id: string): Promise<Task | null>;
  createTask(input: { projectId: string; title: string; dueDate: string | null }): Promise<Task>;
  updateTask(id: string, patch: { title?: string; status?: TaskStatus; dueDate?: string | null }): Promise<Task | null>;
  softDeleteTask(id: string): Promise<boolean>;
}
