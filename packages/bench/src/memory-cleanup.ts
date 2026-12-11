// Every run starts from the same datapack: memories an agent writes during a run (memory_add) describe that run's
// throwaway implementation, and a later run would read them as team facts. Found 2026-12-11: two runs left opposite
// "ADR-F01" notes. After each "with Meko" run, delete the memories created since it started.
import { MekoClient } from '@onecontext/meko-client';

const CLEANUP_CONVERSATION = '00000000-0000-4000-8000-00000000c1ea';

export async function deleteRunMemories(datapackId: string, sinceIso: string): Promise<number> {
  const apiKey = process.env.MEKO_API_KEY;
  if (!apiKey) return 0;
  const meko = await MekoClient.connect({ apiKey, datapackId, agentId: 'onecontext:bench' });
  try {
    let deleted = 0;
    for (let page = 1; page <= 10; page++) {
      const { memories, total_pages } = await meko.memoriesList(CLEANUP_CONVERSATION, page);
      for (const m of memories.filter((m) => m.created_at >= sinceIso)) {
        await meko.memoryDelete(CLEANUP_CONVERSATION, m.id, m.agent_id);
        deleted++;
      }
      if (page >= total_pages) break;
    }
    return deleted;
  } finally {
    await meko.close();
  }
}
