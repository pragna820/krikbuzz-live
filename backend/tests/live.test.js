import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createLive } from '../src/realtime/live.js';

test('50 clients get every ball once, in order, including missed ones', async () => {
  const saved = [];
  const db = {
    match: { findFirst: async () => ({ lastSeq: saved.length }) },
    innings: { findFirst: async () => null },
    ball: { findMany: async ({ where, take }) => saved.filter((b) => b.seq > where.seq.gt).slice(0, take) },
  };
  const server = createServer();
  const publish = createLive(server, db);
  await new Promise((done) => server.listen(0, done));
  const url = `ws://localhost:${server.address().port}/ws?matchId=demo&since=`;
  const bowl = () => {
    const ball = { seq: saved.length + 1, matchId: 'demo' };
    saved.push(ball);
    return publish(ball);
  };

  for (let i = 0; i < 5; i++) await bowl(); // bowled before anyone connects
  const clients = await Promise.all(
    Array.from({ length: 50 }, () => new Promise((done) => {
      const socket = new WebSocket(url + 2);
      socket.got = [];
      socket.onmessage = (e) => socket.got.push(JSON.parse(e.data));
      socket.onopen = () => done(socket);
    }))
  );
  for (let i = 0; i < 5; i++) await bowl();
  await new Promise((done) => setTimeout(done, 500));

  for (const socket of clients) {
    assert.deepEqual(socket.got.map((m) => m.seq), [3, 4, 5, 6, 7, 8, 9, 10]);
    assert.ok(socket.got.every((m) => m.type === 'ball'));
    socket.close();
  }
  server.close();
});
