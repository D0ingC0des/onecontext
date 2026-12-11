import assert from 'node:assert/strict';
import { test } from 'node:test';
import { faqFromStyleGuide } from '../src/faq.mjs';

const guide = `# ofetch team standards

| Id | Rule | ADR | Question |
|---|---|---|---|
| F01 | Errors extend \`FetchError\` with a \`code\`. | ADR-F01 | How do I add a new error kind? |
| F02 | No question here. | ADR-F02 | |

## Layout
| not | a | rule |
`;

test('each rule with a question becomes a section answered by the rule', () => {
  const faq = faqFromStyleGuide(guide);
  assert.match(faq, /^# Team FAQ\n/);
  assert.match(faq, /## How do I add a new error kind\?\nF01 \(ADR-F01\): Errors extend `FetchError` with a `code`\./);
  assert.doesNotMatch(faq, /F02/);
  assert.doesNotMatch(faq, /not \| a/);
});

test('a guide without a Question column yields no FAQ', () => {
  assert.equal(faqFromStyleGuide('# G\n\n| Id | Rule | ADR |\n|---|---|---|\n| R01 | x | ADR-001 |\n'), null);
});
