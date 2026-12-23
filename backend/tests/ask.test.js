import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';

test('Ask the Match gives the AI only stored match data', async (t) => {
  process.env.JWT_SECRET = 'test-secret';
  process.env.GROQ_API_KEY = 'test-key';
  const ball = (seq, batter, batterRuns, isWicket = false) => ({
    seq, batter, bowler: 'Gopal', over: 1, ballInOver: seq, batterRuns, extraRuns: 0, extraType: null, isWicket,
  });
  const balls = [ball(1, 'Arjun', 4), ball(2, 'Arjun', 6), ball(3, 'Kiran', 1), ball(4, 'Arjun', 0, true)];
  const db = {
    match: { findFirst: async () => ({ lastSeq: 4, teamA: 'Hawks', teamB: 'Waves' }) },
    innings: { findFirst: async () => ({ id: 'i', number: 1, battingTeam: 'Hawks', runs: 11, wickets: 1, legalBalls: 4 }) },
    ball: { findMany: async () => [...balls] },
  };

  const realFetch = globalThis.fetch;
  let sent;
  let aiWorks = true;
  globalThis.fetch = async (url, options) => {
    if (!String(url).includes('groq')) return realFetch(url, options);
    sent = JSON.parse(options.body).messages;
    if (!aiWorks) throw new Error('offline (expected in this test)');
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Arjun, 10 runs.' } }] }) };
  };
  const server = createApp(db, {}).listen(0);
  t.after(() => {
    globalThis.fetch = realFetch;
    server.close();
  });

  const ask = (userId) =>
    fetch(`http://localhost:${server.address().port}/api/matches/demo/ask`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jwt.sign({ id: userId, role: 'FAN' }, 'test-secret')}`,
      },
      body: JSON.stringify({ question: 'Who is the top scorer?' }),
    });

  assert.equal((await (await ask('one')).json()).answer, 'Arjun, 10 runs.');
  assert.match(sent[0].content, /Use only the match data/);
  assert.match(sent[0].content, /say you do not know/);
  const data = JSON.parse(sent[1].content.split('\n')[0].replace('Match data: ', ''));
  assert.deepEqual(data.batterRuns, { Arjun: 10, Kiran: 1 });
  assert.deepEqual(data.bowlerWickets, { Gopal: 1 });
  assert.equal(data.score, '11/1 in 0.4 of 20 overs');

  aiWorks = false;
  const failed = await ask('two');
  assert.equal(failed.status, 503);
  assert.equal((await failed.json()).answer, undefined);
});
