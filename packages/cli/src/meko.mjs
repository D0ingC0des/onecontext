// The one Meko call `init` needs: create a datapack through the MCP endpoint. Plain fetch keeps the CLI free of dependencies.
import { randomUUID } from 'node:crypto';

const MCP_URL = 'https://mcp.mekodata.ai/mcp';

/** The tool's JSON payload, from a plain JSON body or a server-sent event stream. */
export function parseMcpResponse(text) {
  const data = text.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim());
  const messages = (data.length ? data : [text]).map((m) => JSON.parse(m));
  const msg = messages.find((m) => m.result || m.error);
  if (!msg) throw new Error('Meko sent no result');
  if (msg.error) throw new Error(`Meko: ${msg.error.message}`);
  const raw = msg.result.content?.find((c) => c.type === 'text')?.text ?? '';
  let payload;
  try { payload = JSON.parse(raw); } catch { payload = raw; }
  if (msg.result.isError || payload?.error) throw new Error(`Meko: ${payload?.detail ?? payload?.error ?? raw}`);
  return payload;
}

/** Names are unique across all of Meko, not per account, so the project name alone would collide. */
export function datapackName(project, suffix = randomUUID().slice(0, 6)) {
  return `rulerecall-${project}-${suffix}`;
}

/** Creates the datapack and returns { id, name }. Never retried: a lost answer could leave a second datapack behind. */
export async function createDatapack({ apiKey, project, fetchImpl = fetch, name = datapackName(project) }) {
  const res = await fetchImpl(MCP_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`, 'User-Agent': 'rulerecall/0.1',
      'Content-Type': 'application/json', Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'tools/call',
      // Meko requires a conversation_id on every call; there is no stored conversation yet, so any UUID works.
      params: { name: 'datapack_create', arguments: { name, description: `Shared memory for the coding agents working on ${project}: standards, decisions and learnings.`, conversation_id: randomUUID() } },
    }),
  });
  if (res.status === 401) throw new Error('Meko refused the API key (401). Check MEKO_API_KEY.');
  const text = await res.text();
  if (!res.ok) throw new Error(`Meko answered ${res.status}: ${text.slice(0, 200)}`);
  const payload = parseMcpResponse(text);
  const id = payload?.datapack_id ?? payload?.datapack?.datapack_id ?? payload?.id;
  if (!id) throw new Error(`Meko did not return a datapack id for "${name}": ${JSON.stringify(payload).slice(0, 200)}`);
  return { id, name };
}
