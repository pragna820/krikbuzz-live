import test from 'node:test';
import assert from 'node:assert/strict';
import { bucketFor, openOver, pointsFor, settle } from '../src/services/predictions.js';

test('run ranges', () => {
  assert.deepEqual([0, 5, 6, 10, 11].map(bucketFor), ['LOW', 'LOW', 'MEDIUM', 'MEDIUM', 'HIGH']);
});

test('close guesses earn 3 points', () => {
  assert.equal(pointsFor('LOW', 3), 10);
  assert.equal(pointsFor('LOW', 8), 3);
  assert.equal(pointsFor('HIGH', 8), 3);
  assert.equal(pointsFor('LOW', 15), 0);
});

test('the next over is open and points are given once', async () => {
  const innings = { id: 'i', matchId: 'demo', cycle: 1, number: 1, runs: 8, wickets: 0, legalBalls: 5 };
  const prediction = { id: 'p', userId: 'u', over: 1, bucket: 'MEDIUM', points: null, innings };
  let score = 0;
  const db = {
    innings: { findFirst: async () => innings },
    prediction: {
      findMany: async () => (prediction.points === null ? [prediction] : []),
      updateMany: async ({ data }) => (Object.assign(prediction, data), { count: 1 }),
    },
    ball: { findMany: async () => [{ batterRuns: 6, extraRuns: 0 }, { batterRuns: 2, extraRuns: 0 }] },
    score: { upsert: async ({ create }) => (score += create.points) },
    $transaction: (run) => run(db),
  };
  assert.deepEqual(await openOver(db, 'demo'), { inningsId: 'i', innings: innings.number, over: 2 });
  await settle(db);
  assert.equal(prediction.points, null); // over 1 is not finished yet
  innings.legalBalls = 6;
  await settle(db);
  await settle(db);
  assert.equal(score, 10);
});
