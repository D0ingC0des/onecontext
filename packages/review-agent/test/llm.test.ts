import type Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { buildRequest, parseReview } from '../src/llm.js';

const text = (t: string) => [{ type: 'text', text: t, citations: null }] as Anthropic.ContentBlock[];

describe('claude api review', () => {
  it('asks for structured output and never forces a tool', () => {
    const req = buildRequest('claude-sonnet-5-5', 'sys', 'diff');
    expect(req.tool_choice).toBeUndefined();
    expect(req.output_config?.format?.type).toBe('json_schema');
  });

  it('parses the review', () => {
    const review = { verdict: 'approve', summary: 'ok', violations: [] };
    expect(parseReview({ content: text(JSON.stringify(review)), stop_reason: 'end_turn' })).toEqual(review);
  });

  it('names the stop reason when the answer is cut off or refused', () => {
    expect(() => parseReview({ content: text('{"verdict":'), stop_reason: 'max_tokens' })).toThrow('max_tokens');
    expect(() => parseReview({ content: [], stop_reason: 'refusal' })).toThrow('refusal');
  });
});
