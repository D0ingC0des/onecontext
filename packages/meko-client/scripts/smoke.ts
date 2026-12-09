// Live check against Meko Cloud. Uses 1 context_search of the Free quota.
import { MekoClient } from '../src/index.js';

const apiKey = process.env.MEKO_API_KEY;
const datapackId = process.env.MEKO_DATAPACK_ID;
if (!apiKey || !datapackId) throw new Error('MEKO_API_KEY and MEKO_DATAPACK_ID are required');

const meko = await MekoClient.connect({ apiKey, datapackId, agentId: 'onecontext:smoke' });
const conv = await meko.conversationCreate('meko-client smoke test');
const r = await meko.contextSearch(conv, 'How must the API return errors?', 3);
console.log('memory:', r.memory.map((m) => m.memory.slice(0, 80)));
console.log('knowledge:', r.knowledge_base.map((k) => k.chunk_text.slice(0, 80)));
console.log('match_quality:', r.match_quality, 'tokens_saved:', r.token_savings?.tokens_saved);
await meko.close();
