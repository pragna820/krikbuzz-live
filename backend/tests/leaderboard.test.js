import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';

test('leaderboard shares ranks on ties and works out accuracy', async (t) => {
  process.env.JWT_SECRET = 'test-secret';
  const score = (userId, points, correct) => ({ userId, points, correct, user: { name: userId } });
  const db = {
    score: { findMany: async () => [score('a', 20, 2), score('b', 20, 2), score('c', 3, 0)] },
    prediction: { groupBy: async () => [{ userId: 'a', _count: { _all: 4 } }, { userId: 'b', _count: { _all: 2 } }] },
  };
  const server = createApp(db, {}).listen(0);
  t.after(() => server.close());
  const url = `http://localhost:${server.address().port}/api/matches/demo/leaderboard`;

  const rows = await (await fetch(url)).json();
  assert.deepEqual(rows.map((r) => [r.rank, r.total, r.accuracy]), [[1, 4, 50], [1, 2, 100], [3, 0, 0]]);

  const headers = { Authorization: `Bearer ${jwt.sign({ id: 'c', role: 'FAN' }, 'test-secret')}` };
  const mine = await (await fetch(`${url}/me`, { headers })).json();
  assert.equal(mine.me.rank, 3);
  assert.equal(mine.players, 3);
  assert.equal((await fetch(`${url}/me`)).status, 401);
});
