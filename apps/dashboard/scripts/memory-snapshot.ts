// Writes src/memory.json: the shared-memory timeline (who wrote what, when, and whether it is shared yet).
// Run locally before a deploy: MEKO_API_KEY=... MEKO_DATAPACK_ID=... pnpm memory:snapshot
// The Meko key never goes to Vercel; the page only ships this file.
// Only the agent, the text, the time and the state are kept: no user names, e-mails or ids.
import { writeFileSync } from 'node:fs';
import type { MemoryEvent } from '../src/model.ts';

const key = process.env.MEKO_API_KEY;
const datapack = process.env.MEKO_DATAPACK_ID;
if (!key || !datapack) {
  console.log('memory-snapshot: MEKO_API_KEY or MEKO_DATAPACK_ID not set, keeping committed src/memory.json');
  process.exit(0);
}
const BASE = 'https://api.mekodata.ai/api/v1';

interface RawMemory { data?: string; memory?: string; agent_id?: string; created_at?: string }

async function pages(path: string, field: 'memories' | 'promoted_memories'): Promise<RawMemory[]> {
  const out: RawMemory[] = [];
  for (let page = 1; page <= 20; page++) {
    const res = await fetch(`${BASE}${path}&datapack_id=${datapack}&page=${page}&page_size=100`, {
      headers: { Authorization: `Bearer ${key}`, 'User-Agent': 'onecontext/0.1' },
    });
    if (!res.ok) throw new Error(`Meko ${path}: ${res.status}`);
    const body = (await res.json()) as { data?: Record<string, unknown> };
    const d = (body.data ?? body) as { total_pages?: number } & Record<string, unknown>;
    out.push(...((d[field] as RawMemory[] | undefined) ?? []));
    if (page >= (d.total_pages ?? 1)) break;
  }
  return out;
}

const toEvent = (m: RawMemory, state: MemoryEvent['state']): MemoryEvent => ({
  agent: m.agent_id ?? 'unknown',
  text: (m.data ?? m.memory ?? '').slice(0, 400),
  created_at: m.created_at ?? '',
  state,
});

const events = [
  ...(await pages('/memories?scope=learnings', 'memories')).map((m) => toEvent(m, 'learning')),
  ...(await pages('/promoted-memories?', 'promoted_memories')).map((m) => toEvent(m, 'shared')),
].filter((e) => e.text && e.created_at);

writeFileSync(new URL('../src/memory.json', import.meta.url), JSON.stringify(events, null, 1) + '\n');
console.log(`memory-snapshot: ${events.length} memory event(s) written`);
