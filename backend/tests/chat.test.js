import test from 'node:test';
import assert from 'node:assert/strict';
import { checkMessage, createLimiter } from '../src/services/chat.js';
import { moderate } from '../src/services/moderation.js';

test('chat messages are checked', () => {
  assert.deepEqual(checkMessage('  Go   Hawks! '), { text: 'Go Hawks!' });
  for (const bad of ['', '   ', 'x'.repeat(201), 'you idiot', 5]) assert.ok(checkMessage(bad).error);
});

test('at most 5 messages in 10 seconds', () => {
  const allowed = createLimiter(5, 10000);
  for (let i = 0; i < 5; i++) assert.equal(allowed('a', 1000 + i), true);
  assert.equal(allowed('a', 5000), false);
  assert.equal(allowed('b', 5000), true);
  assert.equal(allowed('a', 11000), true);
});

test('AI moderation blocks, and nothing passes unchecked', async () => {
  assert.equal(await moderate('x', async () => 'BLOCK'), 'block');
  assert.equal(await moderate('x', async () => 'ALLOW'), 'allow');
  assert.equal(await moderate('x', async () => 'maybe'), 'unavailable');
  assert.equal(await moderate('x', async () => null), 'unavailable');
});
