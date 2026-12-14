// `rulerecall init`: wires a repository to one shared Meko datapack.
// Pure planning (plan) is separate from writing (apply) so it can be tested without touching disk.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

export const MARKER = '## Team memory (Meko)';

/** Agent files and the agent_id prefix each one announces. AGENTS.md is read by Codex and other agents. */
export const AGENT_FILES = [
  { file: 'CLAUDE.md', title: 'Claude Code', prefix: 'claude_code' },
  { file: 'AGENTS.md', title: 'Codex and other agents', prefix: 'codex' },
];

/** Lowercase kebab slug, safe for an agent_id. */
export function slug(name) {
  return name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
}

export function protocolSection({ datapackId, agentId }) {
  return `${MARKER}

This project's coding standards, architecture decisions and learnings live in ONE shared Meko datapack, used by
every coding agent on the team. Do not copy rules into this file; read them from Meko.

- Datapack id: \`${datapackId}\`
- Your agent_id: \`${agentId}\`

### Protocol
1. **Start:** \`conversation_create\` with agent_id, datapack_id and a short \`title\` for the task (required: Meko answers 500 without it). Reuse its id for every call.
2. **Before reading or editing any file (required, never skip):** search the team's context with \`context_search\`,
   **one short question per topic** the task touches (for example "How must the API return errors?", "How are dates
   sent?"), not one long query listing everything: a short, focused question finds the matching rule with a much
   higher score. Start with the task's main topic, then one question for each of errors, input, deletes, dates, lists,
   routes, types or tests that the task touches.
   In the same turn, ask each question with \`knowledgebase_search\` too (agent_id, datapack_id): it is the search that finds
   learnings a person approved (\`source: memory\` in the result). Follow every rule, ADR and approved learning they return.
   Then list the rule ids that apply to this task and apply each one; a change that breaks a returned rule is wrong
   even if the tests pass.
3. **When you make an architecture decision:** \`memory_add\` one sentence, starting with the rule or ADR id if
   there is one. Add the ADR file in \`context/adr/\` too.
4. **When a human corrects you:** \`memory_add\` the correction, so no other agent repeats the mistake.
5. **Before finishing:** run the project's lint and tests; then \`track_token_usage\` for this conversation.
`;
}

const STYLE_GUIDE = `# Style guide

The single source of the team's coding standards. Give each rule an id, a one-line statement, the ADR behind it and the question an agent would ask
(the upload script turns the questions into context/FAQ.md, which agents' searches match best).
This folder is uploaded to the Meko knowledge base; agent files only point here.

| Id | Rule | ADR | Question |
|---|---|---|---|
| R01 | _Example: API errors are always \`{ code, message }\`_ | ADR-001 | How must the API return errors? |
`;

const ADR_TEMPLATE = `# ADR-001: <decision title> (R01)

## Context
What problem forced a decision.

## Decision
What the team does, in one or two sentences.

## Consequences
What becomes easier, what becomes harder, how it is checked (lint rule, test, review).
`;

const readOrNull = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null);

/**
 * Decides what to write. Never overwrites: an existing agent file without the Meko section gets it appended,
 * one that already has it is left alone, and an existing context/ folder is kept as is.
 */
export function plan({ cwd, datapackId, project, read = readOrNull }) {
  const name = slug(project ?? basename(cwd));
  const steps = [];
  for (const a of AGENT_FILES) {
    const path = join(cwd, a.file);
    const section = protocolSection({ datapackId, agentId: `${a.prefix}:${name}` });
    const current = read(path);
    if (current === null) steps.push({ path, action: 'create', content: `# ${name}: instructions for ${a.title}\n\n${section}` });
    else if (current.includes(MARKER)) steps.push({ path, action: 'skip', reason: 'already has the Meko section' });
    else steps.push({ path, action: 'append', content: `${current.replace(/\s*$/, '')}\n\n${section}` });
  }
  if (read(join(cwd, 'context', 'STYLE_GUIDE.md')) === null) {
    steps.push({ path: join(cwd, 'context', 'STYLE_GUIDE.md'), action: 'create', content: STYLE_GUIDE });
    steps.push({ path: join(cwd, 'context', 'adr', 'ADR-001-template.md'), action: 'create', content: ADR_TEMPLATE });
  } else steps.push({ path: join(cwd, 'context'), action: 'skip', reason: 'context/STYLE_GUIDE.md already exists' });
  steps.push(mcpJsonStep(join(cwd, '.mcp.json'), read(join(cwd, '.mcp.json'))));
  const codexPath = join(cwd, '.codex', 'config.toml');
  steps.push(codexConfigStep(codexPath, read(codexPath)));
  return { name, steps };
}

/** Claude Code reads a project .mcp.json; the key stays in the environment (${MEKO_API_KEY}), never in the file. */
export const MEKO_SERVER = { type: 'http', url: 'https://mcp.mekodata.ai/mcp', headers: { Authorization: 'Bearer ${MEKO_API_KEY}' } };

export function mcpJsonStep(path, current) {
  if (current === null) return { path, action: 'create', content: `${JSON.stringify({ mcpServers: { meko: MEKO_SERVER } }, null, 2)}
` };
  let json;
  try { json = JSON.parse(current); } catch { return { path, action: 'skip', reason: 'not valid JSON, add the meko server by hand' }; }
  if (json?.mcpServers?.meko) return { path, action: 'skip', reason: 'already has a meko server' };
  const next = { ...json, mcpServers: { ...(json.mcpServers ?? {}), meko: MEKO_SERVER } };
  return { path, action: 'append', content: `${JSON.stringify(next, null, 2)}
` };
}

/** Codex reads a project .codex/config.toml once the user trusts the folder. Only the variable's name is written. */
export const CODEX_SERVER = `[mcp_servers.meko]
url = "${MEKO_SERVER.url}"
bearer_token_env_var = "MEKO_API_KEY"
`;

export function codexConfigStep(path, current) {
  if (current === null) return { path, action: 'create', content: CODEX_SERVER };
  if (/^\s*\[\s*mcp_servers\s*\.\s*["']?meko["']?\s*\]/m.test(current)) return { path, action: 'skip', reason: 'already has a meko server' };
  return { path, action: 'append', content: `${current.replace(/\s*$/, '')}\n\n${CODEX_SERVER}`.trimStart() };
}

/** The datapack id a previous init wrote in the agent files, so a second run never creates another datapack. */
export function findDatapackId({ cwd, read = readOrNull }) {
  for (const a of AGENT_FILES) {
    const text = read(join(cwd, a.file));
    const id = text?.includes(MARKER) ? text.slice(text.indexOf(MARKER)).match(/Datapack id: `([^`]+)`/)?.[1] : undefined;
    if (id) return id;
  }
  return null;
}

export function apply(steps) {
  for (const s of steps) {
    if (s.action === 'skip') continue;
    mkdirSync(dirname(s.path), { recursive: true });
    writeFileSync(s.path, s.content);
  }
}

export function nextSteps(runner) {
  return `Next steps:
  1. Write your standards in context/ (one rule per row in STYLE_GUIDE.md, one ADR per decision).
  2. Upload them:   ${runner} upload
  3. Open Claude Code or Codex here with MEKO_API_KEY exported. Claude Code asks once to approve the server
     (.mcp.json); Codex asks once to trust the folder (.codex/config.toml).
  4. Commit CLAUDE.md, AGENTS.md, .mcp.json, .codex/config.toml and context/ (no key is written to any of them).`;
}
