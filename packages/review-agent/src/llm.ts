// Claude call with a forced tool so the review always comes back as structured JSON.
import Anthropic from '@anthropic-ai/sdk';
import { RULE_IDS, type ReviewDeps, type ReviewResult } from './review.js';

export const DEFAULT_MODEL = process.env.REVIEW_MODEL ?? 'claude-sonnet-5-5';

const tool = {
  name: 'submit_review',
  description: 'Submit the review of the pull request against the team standards.',
  input_schema: {
    type: 'object' as const,
    properties: {
      verdict: { type: 'string', enum: ['approve', 'request_changes'] },
      summary: { type: 'string', description: 'One or two sentences for the PR author.' },
      violations: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            rule_id: { type: 'string', enum: [...RULE_IDS] },
            file: { type: 'string' },
            line: { type: ['integer', 'null'] },
            detail: { type: 'string' },
            memory_ref: { type: 'string' },
          },
          required: ['rule_id', 'file', 'line', 'detail', 'memory_ref'],
        },
      },
    },
    required: ['verdict', 'summary', 'violations'],
  },
};

export function claudeLlm(apiKey: string, model = DEFAULT_MODEL): ReviewDeps['llm'] {
  const client = new Anthropic({ apiKey });
  return async (system, user) => {
    const msg = await client.messages.create({
      model,
      max_tokens: 4000,
      system,
      tools: [tool],
      tool_choice: { type: 'tool', name: tool.name },
      messages: [{ role: 'user', content: user }],
    });
    const block = msg.content.find((b) => b.type === 'tool_use');
    if (!block || block.type !== 'tool_use') throw new Error('model did not return a review');
    return { result: block.input as ReviewResult, usage: { input_tokens: msg.usage.input_tokens, output_tokens: msg.usage.output_tokens }, model: msg.model };
  };
}
