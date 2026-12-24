import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';

test('health, balls and predictions follow the API contract', async (t) => {
  process.env.JWT_SECRET = 'test-secret';
  const saved = [];
  const db = {
    innings: { findFirst: async () => ({ id: 'i', number: 1, legalBalls: 20, wickets: 1, runs: 30 }) },
    ball: { findMany: async () => [{ seq: 8 }] },
    prediction: { create: async ({ data }) => saved.push(data) },
  };
  const server = createApp(db, {}).listen(0);
  t.after(() => server.close());
  const url = `http://localhost:${server.address().port}/api`;
  const token = jwt.sign({ id: 'u', role: 'FAN' }, 'test-secret');
  const predict = (body) =>
    fetch(`${url}/matches/demo/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });

  assert.equal((await (await fetch(`${url}/health`)).json()).status, 'ok');
  assert.deepEqual(await (await fetch(`${url}/matches/demo/balls?since=7`)).json(), { balls: [{ type: 'ball', seq: 8 }] });

  assert.equal((await predict({ innings: 1, over: 5, bucket: '6-10' })).status, 201);
  assert.deepEqual(saved, [{ userId: 'u', inningsId: 'i', over: 5, bucket: 'MEDIUM' }]);
  assert.equal((await predict({ innings: 1, over: 4, bucket: '6-10' })).status, 409); // already started
  assert.equal((await predict({ innings: 2, over: 5, bucket: '6-10' })).status, 409);
  assert.equal((await predict({ innings: 1, over: 5, bucket: 'MEDIUM' })).status, 400);
});

test('balls returns every ball after since, however many', async (t) => {
  const all = Array.from({ length: 2300 }, (_, i) => ({ seq: i + 1 }));
  const db = { ball: { findMany: async ({ where, take }) => all.filter((b) => b.seq > where.seq.gt).slice(0, take) } };
  const server = createApp(db).listen(0);
  t.after(() => server.close());
  const reply = await fetch(`http://localhost:${server.address().port}/api/matches/demo/balls?since=100`);
  const { balls } = await reply.json();
  assert.equal(balls.length, 2200);
  assert.deepEqual([balls[0].seq, balls.at(-1).seq], [101, 2300]);
});
