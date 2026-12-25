import { crease, isInningsOver, isLegal, randomOutcome } from '../services/scoring.js';

const MATCH_ID = 'demo';
export const TEAMS = {
  'Hyderabad Hawks': ['Arjun', 'Kiran', 'Ravi', 'Sameer', 'Teja', 'Naveen', 'Imran', 'Vikram', 'Suresh', 'Anil', 'Farhan'],
  'Vizag Waves': ['Rohit', 'Manoj', 'Deepak', 'Sai', 'Harsha', 'Praveen', 'Nitin', 'Ajay', 'Karthik', 'Yusuf', 'Gopal'],
};
const [teamA, teamB] = Object.keys(TEAMS);

export function createSimulator(db, { onBall = () => {}, random = Math.random, interval = 2000 } = {}) {
  let timer = null;
  let busy = false;

  // Finds the innings being played, or starts the next one.
  async function currentInnings() {
    const last = await db.innings.findFirst({
      where: { matchId: MATCH_ID },
      orderBy: [{ cycle: 'desc' }, { number: 'desc' }],
    });
    let target = null;
    if (last?.number === 2) {
      const first = await db.innings.findFirst({ where: { matchId: MATCH_ID, cycle: last.cycle, number: 1 } });
      target = first.runs + 1;
    }
    if (last && !isInningsOver(last, target)) return { innings: last, target };

    const chase = last?.number === 1;
    const innings = await db.innings.create({
      data: {
        matchId: MATCH_ID,
        cycle: chase ? last.cycle : (last?.cycle ?? 0) + 1,
        number: chase ? 2 : 1,
        battingTeam: chase ? teamB : teamA,
      },
    });
    return { innings, target: chase ? last.runs + 1 : null };
  }

  // Bowls one delivery and saves the ball and the new score together.
  async function bowl() {
    const match = await db.match.upsert({
      where: { id: MATCH_ID },
      update: {},
      create: { id: MATCH_ID, teamA, teamB },
    });
    const { innings } = await currentInnings();
    const balls = await db.ball.findMany({ where: { inningsId: innings.id }, orderBy: { seq: 'asc' } });
    const bowlingTeam = innings.battingTeam === teamA ? teamB : teamA;
    const over = Math.floor(innings.legalBalls / 6) + 1;
    const outcome = randomOutcome(random);
    const seq = match.lastSeq + 1;

    const [ball, updated] = await db.$transaction([
      db.ball.create({
        data: {
          ...outcome,
          seq,
          matchId: MATCH_ID,
          inningsId: innings.id,
          over,
          ballInOver: (innings.legalBalls % 6) + 1,
          batter: crease(balls, TEAMS[innings.battingTeam]),
          bowler: TEAMS[bowlingTeam][10 - ((over - 1) % 5)],
        },
      }),
      db.innings.update({
        where: { id: innings.id },
        data: {
          runs: { increment: outcome.batterRuns + outcome.extraRuns },
          wickets: { increment: outcome.isWicket ? 1 : 0 },
          legalBalls: { increment: isLegal(outcome) ? 1 : 0 },
        },
      }),
      db.match.update({ where: { id: MATCH_ID }, data: { lastSeq: seq } }),
    ]);
    onBall(ball, updated);
    return ball;
  }

  async function tick() {
    if (busy) return; // never bowl two balls at once
    busy = true;
    try {
      await bowl();
    } catch (error) {
      console.error('Simulator error (will retry):', error.message);
    } finally {
      busy = false;
    }
  }

  return {
    bowl,
    get running() {
      return timer !== null;
    },
    // The next ball is timed from the start of this one, so a slow save never skips a turn.
    start() {
      if (timer !== null) return;
      const next = (wait) => {
        const mine = setTimeout(async () => {
          const began = Date.now();
          await tick();
          if (timer === mine) next(Math.max(0, interval - (Date.now() - began)));
        }, wait);
        timer = mine;
      };
      next(interval);
    },
    stop() {
      clearTimeout(timer);
      timer = null;
    },
  };
}
