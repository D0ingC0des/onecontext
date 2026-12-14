import { describe, expect, it } from 'vitest';
import { MekoClient, MekoRest, MekoToolError, parseToolResult, QuotaExceededError, QuotaGuard, RateLimiter, withRetry } from '../src/index.js';
import type { ToolCaller } from '../src/index.js';

const text = (v: unknown): { content: { type: string; text: string }[] } => ({ content: [{ type: 'text', text: JSON.stringify(v) }] });

function fakeCaller(responses: Record<string, unknown>): ToolCaller & { calls: { name: string; arguments: Record<string, unknown> }[] } {
  const calls: { name: string; arguments: Record<string, unknown> }[] = [];
  return {
    calls,
    async callTool(p) {
      calls.push(p);
      return text(responses[p.name] ?? {});
    },
  };
}

const client = (caller: ToolCaller, quota = new QuotaGuard(null)): MekoClient =>
  new MekoClient({ datapackId: 'dp', agentId: 'test:onecontext', caller, quota, limiter: new RateLimiter({ burst: 1000 }) });

describe('parseToolResult', () => {
  it('parses JSON text blocks', () => {
    expect(parseToolResult('x', text({ a: 1 }))).toEqual({ a: 1 });
  });
  it('throws on an error payload', () => {
    expect(() => parseToolResult('x', text({ error: 'conversation_id_required' }))).toThrow(MekoToolError);
  });
});

describe('MekoClient', () => {
  it('sends datapack and agent ids and normalizes context_search', async () => {
    const caller = fakeCaller({ context_search: { results: { memory: [{ id: 'm1', memory: 'ADR-001' }], conversation: { hits: [], thread: [] } }, match_quality: 'mid', token_savings: { tokens_saved: 10 } } });
    const r = await client(caller).contextSearch('c1', 'errors');
    expect(r.memory[0]?.memory).toBe('ADR-001');
    expect(r.knowledge_base).toEqual([]);
    expect(r.conversation).toEqual([]);
    expect(r.token_savings?.tokens_saved).toBe(10);
    expect(caller.calls[0]?.arguments).toMatchObject({ datapack_id: 'dp', agent_id: 'test:onecontext', conversation_id: 'c1' });
  });

  it('teamSearch adds approved memories that context_search leaves out, once, and no other document', async () => {
    const approved = (id: string, text: string): object => ({ id: `kb-${id}`, chunk_text: text, metadata_filters: { source: 'memory', memory_id: id } });
    const caller = fakeCaller({
      context_search: { results: { memory: [{ id: 'm1', memory: 'private note' }], knowledge_base: [{ id: 'k1', chunk_text: 'ADR-001' }] } },
      knowledgebase_search: { results: [approved('m1', 'private note'), approved('m2', 'approved learning'), { id: 'k2', chunk_text: 'ADR-002', metadata_filters: {} }] },
    });
    const r = await client(caller).teamSearch('c1', 'errors');
    expect(r.memory.map((m) => m.id)).toEqual(['m1', 'm2']);
    expect(r.memory[1]?.memory).toBe('approved learning');
    expect(r.knowledge_base.map((k) => k.id)).toEqual(['k1']);
    expect(caller.calls.map((c) => c.name).sort()).toEqual(['context_search', 'knowledgebase_search']);
  });

  it('fills total_tokens when tracking usage', async () => {
    const caller = fakeCaller({});
    await client(caller).trackTokenUsage('c1', { name: 'run', input_tokens: 10, output_tokens: 5 });
    expect(caller.calls[0]?.arguments.total_tokens).toBe(15);
  });

  it('stops at 80% of the Free quota', async () => {
    const quota = new QuotaGuard(null);
    for (let i = 0; i < 800; i++) quota.record('context_search');
    await expect(client(fakeCaller({}), quota).contextSearch('c1', 'q')).rejects.toBeInstanceOf(QuotaExceededError);
  });
});

describe('MekoRest', () => {
  it('returns the learning text as memory, whichever field the API uses', async () => {
    const body = { data: { memories: [{ id: 'm1', data: 'ADR-001' }, { id: 'm2', memory: 'ADR-002' }] } };
    const rest = new MekoRest('key', 'dp', 'https://meko.test', async () => new Response(JSON.stringify(body)));
    expect((await rest.listLearnings()).map((l) => l.memory)).toEqual(['ADR-001', 'ADR-002']);
  });
});

describe('rate limiting', () => {
  it('waits when the bucket is empty', async () => {
    let now = 0;
    const waits: number[] = [];
    const rl = new RateLimiter({ burst: 1, perMinute: 60, now: () => now, sleep: async (ms) => { waits.push(ms); now += ms; } });
    await rl.take();
    await rl.take();
    expect(waits).toEqual([1000]);
  });

  it('retries only rate-limited errors', async () => {
    let n = 0;
    const r = await withRetry(async () => { if (n++ < 2) throw new Error('PAT_RATE_LIMITED'); return 'ok'; }, (e) => String(e).includes('RATE_LIMITED'), async () => {});
    expect(r).toBe('ok');
    await expect(withRetry(async () => { throw new Error('boom'); }, () => false, async () => {})).rejects.toThrow('boom');
  });
});
