import { WebSocketServer } from 'ws';
import { ballLine } from '../services/commentary.js';
import { scorecard } from '../services/scorecard.js';
import { createSummariser } from '../services/summary.js';
import { TEAMS } from '../simulator/simulator.js';
import { atCrease, isInningsOver, oversText, runRate } from '../services/scoring.js';

const summarise = createSummariser();

// Everything the live page needs, read from the database.
export async function matchState(db, matchId) {
  const match = await db.match.findFirst({ where: { id: matchId } });
  const current = match && (await db.innings.findFirst({
    where: { matchId },
    orderBy: [{ cycle: 'desc' }, { number: 'desc' }],
  }));
  if (!current) return { type: 'state', seq: 0, innings: null };

  const first = current.number === 2
    ? await db.innings.findFirst({ where: { matchId, cycle: current.cycle, number: 1 } })
    : null;
  const target = first ? first.runs + 1 : null;
  const balls = await db.ball.findMany({
    where: { inningsId: current.id },
    include: { commentary: true },
    orderBy: { seq: 'asc' },
  });

  let result = null;
  if (target && isInningsOver(current, target)) {
    const bowlingTeam = current.battingTeam === match.teamA ? match.teamB : match.teamA;
    if (current.runs >= target) result = `${current.battingTeam} won by ${10 - current.wickets} wickets`;
    else if (current.runs === target - 1) result = 'Match tied';
    else result = `${bowlingTeam} won by ${target - 1 - current.runs} runs`;
  }

  // Runs and wickets in each over, for the graph.
  const overs = [];
  for (const b of balls) {
    const o = (overs[b.over - 1] ??= { over: b.over, runs: 0, wickets: 0 });
    o.runs += b.batterRuns + b.extraRuns;
    if (b.isWicket) o.wickets += 1;
  }

  // The latest finished innings: this one if the match is over, else the one before it.
  let summary = null;
  try {
    const done = result ? current : (await db.innings.findMany({
      where: { matchId }, orderBy: [{ cycle: 'desc' }, { number: 'desc' }], take: 2,
    }))[1];
    if (done) summary = await summarise(db, done);
  } catch (error) {
    console.error('Summary failed:', error.message); // the score still goes out
  }

  return {
    summary,
    overs: overs.filter(Boolean),
    type: 'state',
    seq: match.lastSeq,
    innings: { ...current, overs: oversText(current.legalBalls), runRate: runRate(current.runs, current.legalBalls) },
    first: first && { team: first.battingTeam, runs: first.runs, wickets: first.wickets, overs: oversText(first.legalBalls) },
    target,
    result,
    teams: [match.teamA, match.teamB],
    scorecard: scorecard(balls, result || !TEAMS[current.battingTeam] ? [] : atCrease(balls, TEAMS[current.battingTeam])),
    balls: balls.slice(-12).map(({ commentary, ...b }) => ({ ...b, text: commentary?.text ?? ballLine(b) })),
  };
}

// /ws sends only "ball" messages, in seq order, with no gaps or repeats.
// Chat uses its own address, /ws/chat.
export function createLive(server, db) {
  const balls = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const chat = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const send = (socket, message) => socket.readyState === 1 && socket.send(JSON.stringify(message));

  server.on('upgrade', (req, stream, head) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const wss = { '/ws': balls, '/ws/chat': chat }[pathname];
    if (!wss) return stream.destroy();
    wss.handleUpgrade(req, stream, head, (socket) => wss.emit('connection', socket, req));
  });

  // Sends every saved ball after the last one this socket received.
  async function catchUp(socket) {
    let page;
    do {
      page = await db.ball.findMany({
        where: { matchId: socket.matchId, seq: { gt: socket.lastSeq } },
        orderBy: { seq: 'asc' },
        take: 500,
      });
      for (const ball of page) {
        send(socket, { ...ball, type: 'ball' });
        socket.lastSeq = ball.seq;
      }
    } while (page.length === 500 && socket.readyState === 1);
  }

  // One job at a time per socket, so messages can never overtake each other.
  function queue(socket, job) {
    socket.queue = socket.queue.then(job).catch((error) => {
      console.error('Live connection error:', error.message);
      socket.close(1011); // the browser reconnects and catches up
    });
  }

  const matchOf = (req) => new URL(req.url, 'http://localhost').searchParams;

  chat.on('connection', (socket, req) => {
    socket.on('error', () => socket.terminate());
    socket.matchId = matchOf(req).get('matchId') || 'demo';
  });

  balls.on('connection', (socket, req) => {
    socket.on('error', () => socket.terminate());
    const query = matchOf(req);
    socket.matchId = query.get('matchId') || 'demo';
    socket.queue = Promise.resolve();
    queue(socket, async () => {
      const since = query.get('since');
      if (since !== null && /^\d+$/.test(since)) {
        socket.lastSeq = Number(since);
        await catchUp(socket);
      } else {
        // No "since": only balls bowled from now on.
        socket.lastSeq = (await db.match.findFirst({ where: { id: socket.matchId } }))?.lastSeq ?? 0;
      }
    });
  });

  const watching = (matchId) => [...balls.clients].filter((s) => s.matchId === matchId);

  // Called by the simulator after each ball has been saved.
  async function publish(ball) {
    // The ball goes out first. Nothing is read from the database before it.
    for (const socket of watching(ball.matchId)) {
      queue(socket, async () => {
        if (ball.seq <= socket.lastSeq) return;
        if (ball.seq > socket.lastSeq + 1) return catchUp(socket);
        send(socket, { ...ball, type: 'ball' });
        socket.lastSeq = ball.seq;
      });
    }

    // The full score follows on the website's chat socket, read once for everyone.
    const listeners = [...chat.clients].filter((s) => s.matchId === ball.matchId);
    if (!listeners.length) return;
    const state = await matchState(db, ball.matchId).catch(() => null);
    if (state) for (const socket of listeners) send(socket, state);
  }

  publish.viewers = (matchId) => watching(matchId).length;

  publish.chat = (message) => {
    for (const socket of chat.clients) if (socket.matchId === message.matchId) send(socket, message);
  };

  return publish;
}
