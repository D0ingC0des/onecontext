import { describe, expect, it } from 'vitest';
import { violationsFromComment } from '../src/review.js';

describe('harvesting learnings from a review comment', () => {
  it('turns each violation row into one learning sentence', () => {
    const body = [
      '| Rule | Where | Problem | Source |',
      '|---|---|---|---|',
      '| R03 | `src/routes/tasks.ts:2` | physical DELETE | ADR-003 |',
    ].join('\n');
    expect(violationsFromComment(body)).toEqual(['R03 learning: physical DELETE (seen in src/routes/tasks.ts:2; source ADR-003).']);
  });
});
