import { describe, expect, it } from 'vitest';
import { parseStream } from '../src/claude-headless.js';

const line = (o: unknown) => JSON.stringify(o);
const stream = (assistantContent: unknown[], result = 'Done.') => [
  line({ type: 'system', subtype: 'init', mcp_servers: [{ name: 'meko', status: 'connected' }] }),
  line({ type: 'assistant', message: { content: assistantContent } }),
  line({ type: 'result', result, num_turns: 3, is_error: false, usage: { input_tokens: 10, output_tokens: 5 } }),
].join('\n');

describe('parseStream', () => {
  it('counts tool calls and reads MCP status', () => {
    const t = parseStream(stream([{ type: 'tool_use', name: 'mcp__meko__context_search' }, { type: 'tool_use', name: 'Edit' }, { type: 'tool_use', name: 'Edit' }]));
    expect(t.tools).toEqual({ mcp__meko__context_search: 1, Edit: 2 });
    expect(t.mcpStatus).toBe('meko:connected');
    expect(t.numTurns).toBe(3);
  });

  it('flags a Skill call as contamination', () => {
    expect(parseStream(stream([{ type: 'tool_use', name: 'Skill' }])).contamination).toContain('Skill called 1x');
  });

  it('flags a mention of the operator memory, in text or in the final message', () => {
    expect(parseStream(stream([{ type: 'text', text: 'Reading the central memory hub first.' }])).contamination).toContain('agent mentioned the operator memory');
    expect(parseStream(stream([], 'I read only part of your memória central.')).contamination).toContain('agent mentioned the operator memory');
  });

  it('is clean for an ordinary run (isolated mode is the default)', () => {
    expect(parseStream(stream([{ type: 'tool_use', name: 'Read' }])).contamination).toEqual([]);
  });

  it('fails loudly when there is no result event', () => {
    expect(() => parseStream(line({ type: 'system', subtype: 'init' }))).toThrow('no result event');
  });
});
