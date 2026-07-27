import assert from 'node:assert/strict';
import { test } from 'node:test';

import { normalize } from './pipeline.js';

test('carries a recorded model id through unchanged', () => {
  const record = normalize({ vendor: 'openai', tag: 'gpt-4o' });
  assert.equal(record.tag, 'gpt-4o');
});
