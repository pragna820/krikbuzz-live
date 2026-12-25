import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulator } from '../src/simulator/simulator.js';

test('a slow ball does not make the next one wait a whole extra turn', async () => {
  const starts = [];
  const db = { match: { upsert: async () => {
    starts.push(Date.now());
    await new Promise((done) => setTimeout(done, 120));
    throw new Error('slow database (expected in this test)');
  } } };
  const simulator = createSimulator(db, { interval: 100 });
  simulator.start();
  await new Promise((done) => setTimeout(done, 500));
  simulator.stop();
  assert.ok(starts.length >= 3);
  assert.ok(starts[2] - starts[1] < 180);
});
