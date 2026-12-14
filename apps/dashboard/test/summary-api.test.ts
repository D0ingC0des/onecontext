import type { VercelRequest, VercelResponse } from '@vercel/node';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const end = vi.fn(async () => undefined);
const connect = vi.fn(() => ({ end }));
const loadSummary = vi.fn();
vi.mock('postgres', () => ({ default: connect }));
vi.mock('../api/_queries.js', () => ({ loadSummary }));
const { default: handler } = await import('../api/summary.js');

async function call(method: string, url: string) {
  const out = { status: 0, body: undefined as unknown, headers: {} as Record<string, string> };
  const res = {
    setHeader: (k: string, v: string) => { out.headers[k] = v; },
    status: (s: number) => { out.status = s; return res; },
    json: (b: unknown) => { out.body = b; return res; },
  };
  await handler({ method, url } as VercelRequest, res as unknown as VercelResponse);
  return out;
}

describe('/api/summary', () => {
  let log: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('DATABASE_URL', 'postgres://user:secret@host/db');
    log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => { vi.unstubAllEnvs(); log.mockRestore(); });

  it('answers a plain GET and lets the CDN cache it', async () => {
    loadSummary.mockResolvedValue({ runs: [] });
    const r = await call('GET', '/api/summary');
    expect(r).toMatchObject({ status: 200, body: { runs: [] } });
    expect(r.headers['Cache-Control']).toContain('s-maxage=300');
    expect(end).toHaveBeenCalledOnce();
  });

  it('refuses a query string without opening a connection', async () => {
    const r = await call('GET', '/api/summary?x=1');
    expect(r).toMatchObject({ status: 400, body: { code: 'VALIDATION_ERROR' } });
    expect(connect).not.toHaveBeenCalled();
  });

  it('refuses other methods without opening a connection', async () => {
    const r = await call('POST', '/api/summary');
    expect(r).toMatchObject({ status: 405, body: { code: 'METHOD_NOT_ALLOWED' }, headers: { Allow: 'GET, HEAD' } });
    expect(connect).not.toHaveBeenCalled();
  });

  it('hides driver details from the answer and the log, and is not cached', async () => {
    loadSummary.mockRejectedValue(Object.assign(new Error('password failed for user at host'), { code: '28P01' }));
    const r = await call('GET', '/api/summary');
    expect(r).toMatchObject({ status: 500, body: { code: 'INTERNAL' }, headers: { 'Cache-Control': 'no-store' } });
    const line = String(log.mock.calls[0]?.[0]);
    expect(JSON.parse(line)).toMatchObject({ route: '/api/summary', status: 500, error: '28P01' });
    expect(line + JSON.stringify(r.body)).not.toMatch(/password|host/);
    expect(end).toHaveBeenCalledOnce();
  });
});
