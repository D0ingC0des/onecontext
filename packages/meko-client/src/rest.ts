// REST endpoints that MCP does not cover: learnings review (promote / keep private).
import type { Learning } from './types.js';

export class MekoRest {
  constructor(
    private readonly apiKey: string,
    private readonly datapackId: string,
    private readonly base = 'https://api.mekodata.ai/api/v1',
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private async req<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await this.fetchImpl(`${this.base}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${this.apiKey}`, 'User-Agent': 'rulerecall/0.1', 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
    const body = (await res.json().catch(() => ({}))) as { data?: T } & Record<string, unknown>;
    if (!res.ok) throw new Error(`Meko REST ${init.method ?? 'GET'} ${path}: ${res.status} ${JSON.stringify(body).slice(0, 300)}`);
    return (body.data ?? body) as T;
  }

  async listLearnings(): Promise<Learning[]> {
    // This endpoint names the text `data`; MCP names it `memory`. Callers always get `memory`.
    type Raw = Omit<Learning, 'memory'> & { id: string; memory?: string; data?: string };
    const r = await this.req<Raw[] | { memories?: Raw[]; results?: Raw[] }>(`/memories?datapack_id=${this.datapackId}&scope=learnings`);
    const rows = Array.isArray(r) ? r : (r.memories ?? r.results ?? []);
    return rows.map((l) => ({ ...l, memory: l.memory ?? l.data ?? '' }));
  }

  /** Promote learnings to shared (collective) knowledge. Body per models.PromoteMemoriesRequest. */
  async promote(memoryIds: string[]): Promise<unknown> {
    return this.req('/promote-memories', { method: 'POST', body: JSON.stringify({ datapack_id: this.datapackId, memory_ids: memoryIds }) });
  }

  async keepPrivate(memoryIds: string[]): Promise<unknown> {
    return this.req('/keep-as-memory', { method: 'POST', body: JSON.stringify({ datapack_id: this.datapackId, memory_ids: memoryIds }) });
  }
}
