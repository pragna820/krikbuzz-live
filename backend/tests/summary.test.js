import test from 'node:test';
import assert from 'node:assert/strict';
import { createSummariser } from '../src/services/summary.js';

const ball = (batter, batterRuns, isWicket = false) => ({ batter, batterRuns, extraRuns: 0, isWicket, bowler: 'Ajay', over: 1 });
const db = { ball: { findMany: async () => [ball('Ravi', 6), ball('Ravi', 4), ball('Teja', 0, true)] } };
const innings = { id: 'i', battingTeam: 'Hawks', runs: 10, wickets: 1 };

test('three highlights come from the balls, and made-up numbers are refused', async () => {
  const summary = await createSummariser({ ask: async () => 'Hawks smashed 99 runs.' })(db, innings);
  assert.deepEqual(summary.highlights, ['Top batter: Ravi with 10 runs.', 'Top bowler: Ajay with 1 wicket.', 'Biggest over: over 1 with 10 runs.']);
  assert.equal(summary.text, null);
});
