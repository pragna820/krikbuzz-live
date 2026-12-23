import test from 'node:test';
import assert from 'node:assert/strict';
import { askAI } from '../src/services/ai.js';
import { createCommentator } from '../src/services/commentary.js';

const request = { model: 'm', system: 's', user: 'u', maxTokens: 10 };

test('AI failures do not break the app', async () => {
  process.env.GROQ_API_KEY = 'test';
  const ok = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: ' Six! ' } }] }) });
  assert.equal(await askAI(request, ok), 'Six!');
  assert.equal(await askAI(request, async () => { throw new Error('offline (expected in this test)'); }), null);
});

test('every ball gets a line, AI is used sparingly', async () => {
  const lines = [];
  let time = 0;
  const comment = createCommentator(
    { commentary: { create: async ({ data }) => lines.push(data.text) } },
    { viewers: () => 1 },
    { ask: async () => 'AI line', now: () => time }
  );
  const six = { id: 'b', batterRuns: 6, isWicket: false, batter: 'A', bowler: 'B', matchId: 'demo' };
  await comment(six);
  await comment(six); // too soon for AI
  await comment({ ...six, batterRuns: 1 });
  time = 600000;
  await comment(six);
  assert.deepEqual(lines, ['AI line', 'B to A: SIX!', 'B to A: 1 run.', 'AI line']);
});
