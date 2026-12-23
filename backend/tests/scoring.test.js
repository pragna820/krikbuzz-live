import test from 'node:test';
import assert from 'node:assert/strict';
import { crease, isInningsOver, isLegal, oversText, runRate } from '../src/services/scoring.js';
import { createSimulator } from '../src/simulator/simulator.js';

const ball = (extra = {}) => ({ batterRuns: 0, extraRuns: 0, extraType: null, isWicket: false, ...extra });

test('overs, run rate and extras', () => {
  assert.equal(oversText(13), '2.1');
  assert.equal(runRate(45, 30), 9);
  assert.equal(isLegal(ball({ extraType: 'wide' })), false);
  assert.equal(isLegal(ball({ extraType: 'noball' })), false);
  assert.equal(isInningsOver({ runs: 100, wickets: 3, legalBalls: 60 }, 100), true);
  assert.equal(isInningsOver({ runs: 99, wickets: 3, legalBalls: 60 }, 100), false);
});

test('strike changes correctly', () => {
  const players = ['A', 'B', 'C'];
  assert.equal(crease([ball({ batterRuns: 1 })], players), 'B');
  assert.equal(crease(Array(6).fill(ball()), players), 'B');
  assert.equal(crease([ball({ isWicket: true })], players), 'C');
});

test('simulator numbers balls and keeps the score across innings', async () => {
  const innings = [];
  const balls = [];
  const match = { lastSeq: 0 };
  const db = {
    match: { upsert: async () => ({ ...match }), update: async ({ data }) => Object.assign(match, data) },
    innings: {
      findFirst: async ({ where }) =>
        where.number ? innings.find((i) => i.cycle === where.cycle && i.number === where.number) : innings.at(-1),
      create: async ({ data }) => {
        const row = { id: innings.length, runs: 0, wickets: 0, legalBalls: 0, ...data };
        innings.push(row);
        return row;
      },
      update: async ({ where, data }) => {
        const row = innings[where.id];
        for (const [key, value] of Object.entries(data)) row[key] += value.increment;
        return row;
      },
    },
    ball: {
      findMany: async ({ where }) => balls.filter((b) => b.inningsId === where.inningsId),
      create: async ({ data }) => (balls.push(data), data),
    },
    $transaction: (list) => Promise.all(list),
  };
  const simulator = createSimulator(db);
  for (let i = 0; i < 800; i++) await simulator.bowl();

  balls.forEach((b, i) => assert.equal(b.seq, i + 1));
  assert.ok(innings.length >= 4, 'restarts after both innings');
  for (const inning of innings) {
    const own = balls.filter((b) => b.inningsId === inning.id);
    assert.equal(inning.runs, own.reduce((sum, b) => sum + b.batterRuns + b.extraRuns, 0));
    assert.equal(inning.legalBalls, own.filter(isLegal).length);
    assert.ok(inning.legalBalls <= 120 && inning.wickets <= 10);
  }
});
