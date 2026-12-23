import test from 'node:test';
import assert from 'node:assert/strict';
import { scorecard } from '../src/services/scorecard.js';
import { atCrease } from '../src/services/scoring.js';

const b = (batterRuns = 0, extraType = null, extraRuns = 0, isWicket = false) => ({
  over: 1, batter: 'A', bowler: 'B', batterRuns, extraRuns, extraType, isWicket,
});

test('wides, no balls, byes and wickets are counted for the right person', () => {
  const card = scorecard([b(4), b(0, 'wide', 1), b(6, 'noball', 1), b(0, 'bye', 4), b(0, null, 0, true)], ['C', 'D']);
  assert.deepEqual(card.batting[0], {
    name: 'A', runs: 10, balls: 4, fours: 1, sixes: 1, out: true, strikeRate: 250, onStrike: false,
  });
  assert.deepEqual(card.batting.slice(1).map((p) => [p.name, p.onStrike]), [['C', true], ['D', false]]);
  assert.deepEqual(card.bowling, [{ name: 'B', runs: 12, wickets: 1, maidens: 0, overs: '0.3', economy: 24 }]);
  assert.deepEqual(card.partnership, { runs: 0, balls: 0 });
});

test('maidens, partnership and strike after byes', () => {
  const over = [b(0, 'legbye', 1), b(), b(), b(), b(), b()];
  const card = scorecard(over);
  assert.equal(card.bowling[0].maidens, 1); // leg byes do not spoil a maiden
  assert.deepEqual(card.partnership, { runs: 1, balls: 6 });
  assert.deepEqual(atCrease([b(0, 'bye', 1)], ['A', 'C']), ['C', 'A']);
});
