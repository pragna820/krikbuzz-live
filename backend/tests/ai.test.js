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

test('one AI request gives a remark for every ball, and numbers from AI are refused', async () => {
  const lines = [];
  let asked = 0;
  const comment = createCommentator(
    { commentary: { create: async ({ data }) => lines.push(data.text) } },
    { viewers: () => 1 },
    { ask: async () => { asked += 1; return '{"six":["{batter} clears the ropes!","That makes 99!","Three in succession!"]}'; }, now: () => 0 }
  );
  const six = { id: 'b', seq: 1, batterRuns: 6, isWicket: false, batter: 'A', bowler: 'B', matchId: 'demo' };
  await comment(six); // the set is still on its way
  await new Promise((resolve) => setImmediate(resolve));
  await comment(six);
  await comment({ ...six, batterRuns: 1 });
  assert.equal(asked, 1);
  assert.deepEqual(lines, ['B to A: SIX!', 'B to A: SIX! A clears the ropes!', 'B to A: 1 run.']);
});
