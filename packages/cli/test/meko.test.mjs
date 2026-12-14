import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createDatapack, datapackName, parseMcpResponse } from '../src/meko.mjs';

const sse = (payload) => `event: message\r\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: JSON.stringify(payload) }], isError: false } })}\r\n\r\n`;

test('creates the datapack through MCP and returns its id', async () => {
  let sent;
  const fetchImpl = async (_url, init) => { sent = init; return new Response(sse({ datapack_id: 'dp-1' })); };
  assert.deepEqual(await createDatapack({ apiKey: 'k', project: 'api', name: 'rulerecall-api-abc', fetchImpl }), { id: 'dp-1', name: 'rulerecall-api-abc' });
  const { params } = JSON.parse(sent.body);
  assert.equal(params.name, 'datapack_create');
  assert.equal(params.arguments.name, 'rulerecall-api-abc');
  assert.ok(params.arguments.conversation_id);
  assert.equal(sent.headers.Authorization, 'Bearer k');
});

test('reports a refused key, an HTTP error, a tool error and a missing id', async () => {
  const run = (res) => createDatapack({ apiKey: 'k', project: 'api', fetchImpl: async () => res });
  await assert.rejects(run(new Response('{}', { status: 401 })), /MEKO_API_KEY/);
  await assert.rejects(run(new Response('down', { status: 503 })), /503/);
  await assert.rejects(run(new Response(sse({ error: 'quota', detail: 'Datapack limit reached' }))), /Datapack limit reached/);
  await assert.rejects(run(new Response(sse({ ok: true }))), /did not return a datapack id/);
});

test('reads plain JSON answers and makes a different name each time', () => {
  assert.equal(parseMcpResponse(JSON.stringify({ result: { content: [{ type: 'text', text: '{"a":1}' }] } })).a, 1);
  assert.throws(() => parseMcpResponse(JSON.stringify({ error: { message: 'bad request' } })), /bad request/);
  assert.notEqual(datapackName('api'), datapackName('api'));
  assert.match(datapackName('api'), /^rulerecall-api-[0-9a-f]{6}$/);
});
