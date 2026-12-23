import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createLive } from '../src/realtime/live.js';

test('50 clients each receive every live ball within one second', async (t) => {
  const saved = [];
  const db = {
    match: { findFirst: async () => ({ lastSeq: saved.length }) },
    innings: { findFirst: async () => null },
    ball: { findMany: async ({ where }) => saved.filter((b) => b.seq > where.seq.gt) },
  };
  const server = createServer();
  const publish = createLive(server, db);
  await new Promise((done) => server.listen(0, done));
  const delays = [];
  const clients = await Promise.all(
    Array.from({ length: 50 }, () => new Promise((done) => {
      const socket = new WebSocket(`ws://localhost:${server.address().port}/ws?matchId=demo&since=0`);
      socket.onmessage = (e) => delays.push(performance.now() - JSON.parse(e.data).sentAt);
      socket.onopen = () => done(socket);
    }))
  );
  t.after(() => {
    clients.forEach((c) => c.close());
    server.close();
  });

  for (let seq = 1; seq <= 20; seq++) {
    const ball = { seq, matchId: 'demo', sentAt: performance.now() };
    saved.push(ball);
    await publish(ball);
    await new Promise((done) => setTimeout(done, 20));
  }
  await new Promise((done) => setTimeout(done, 500));

  assert.equal(delays.length, 50 * 20);
  const worst = Math.max(...delays);
  t.diagnostic(`worst delivery ${worst.toFixed(1)} ms (stand-in database, one computer)`);
  assert.ok(worst < 1000);
});
