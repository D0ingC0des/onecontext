// Claude call with structured outputs so the review always comes back as JSON that matches the schema.
// Current models reject a forced tool_choice with a 400, so the schema goes in output_config instead.
import Anthropic from '@anthropic-ai/sdk';
import { RULE_IDS, type ReviewDeps, type ReviewResult } from './review.js';

export const DEFAULT_MODEL = process.env.REVIEW_MODEL ?? 'claude-sonnet-5-5';

const REVIEW_SCHEMA = {
  type: 'object',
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
          line: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
          detail: { type: 'string' },
          memory_ref: { type: 'string' },
        },
        required: ['rule_id', 'file', 'line', 'detail', 'memory_ref'],
        additionalProperties: false,
      },
    },
  },
  required: ['verdict', 'summary', 'violations'],
  additionalProperties: false,
};

export function buildRequest(model: string, system: string, user: string): Anthropic.MessageCreateParamsNonStreaming {
  return {
    model,
    // Thinking counts toward this limit, so leave room for it on top of the review itself.
    max_tokens: 16000,
    system,
    output_config: { format: { type: 'json_schema', schema: REVIEW_SCHEMA } },
    messages: [{ role: 'user', content: user }],
  };
}

/** A refused or cut-off answer is not a review: fail with the reason instead of parsing half of it. */
export function parseReview(msg: Pick<Anthropic.Message, 'content' | 'stop_reason'>): ReviewResult {
  if (msg.stop_reason !== 'end_turn') throw new Error(`model did not return a review (stop_reason: ${msg.stop_reason})`);
  const text = msg.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  if (!text) throw new Error('model did not return a review (empty answer)');
  return JSON.parse(text) as ReviewResult;
}

export function claudeLlm(apiKey: string, model = DEFAULT_MODEL): ReviewDeps['llm'] {
  const client = new Anthropic({ apiKey });
  return async (system, user) => {
    const msg = await client.messages.create(buildRequest(model, system, user));
    return { result: parseReview(msg), usage: { input_tokens: msg.usage.input_tokens, output_tokens: msg.usage.output_tokens }, model: msg.model };
  };
}
