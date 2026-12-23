import { isInningsOver } from './scoring.js';

export const bucketFor = (runs) => (runs <= 5 ? 'LOW' : runs <= 10 ? 'MEDIUM' : 'HIGH');

const BUCKETS = ['LOW', 'MEDIUM', 'HIGH'];

// Exact guess: 10 points. Neighbouring range: 3. Otherwise 0.
export function pointsFor(guess, runs) {
  const distance = Math.abs(BUCKETS.indexOf(guess) - BUCKETS.indexOf(bucketFor(runs)));
  return [10, 3, 0][distance];
}

// The over fans can still predict: the one after the over being played.
export async function openOver(db, matchId) {
  const innings = await db.innings.findFirst({
    where: { matchId },
    orderBy: [{ cycle: 'desc' }, { number: 'desc' }],
  });
  if (!innings) return null;
  const over = Math.floor(innings.legalBalls / 6) + 2;
  if (over > 20 || isInningsOver(innings, await targetFor(db, innings))) return null;
  return { inningsId: innings.id, innings: innings.number, over };
}

async function targetFor(db, innings) {
  if (innings.number !== 2) return null;
  const first = await db.innings.findFirst({
    where: { matchId: innings.matchId, cycle: innings.cycle, number: 1 },
  });
  return first.runs + 1;
}

// Gives points for every prediction whose over has finished.
export async function settle(db) {
  const waiting = await db.prediction.findMany({ where: { points: null }, include: { innings: true } });
  for (const prediction of waiting) {
    const { innings, over } = prediction;
    const ended = isInningsOver(innings, await targetFor(db, innings));
    if (!ended && innings.legalBalls < over * 6) continue;

    const balls = await db.ball.findMany({ where: { inningsId: innings.id, over } });
    const runs = balls.reduce((sum, b) => sum + b.batterRuns + b.extraRuns, 0);
    // An over that was never bowled earns nothing.
    const points = balls.length ? pointsFor(prediction.bucket, runs) : 0;
    const won = points === 10;

    // Both changes happen together, and only once per prediction.
    await db.$transaction(async (tx) => {
      const { count } = await tx.prediction.updateMany({
        where: { id: prediction.id, points: null },
        data: { points },
      });
      if (!count) return;
      const key = { userId: prediction.userId, matchId: innings.matchId };
      await tx.score.upsert({
        where: { userId_matchId: key },
        create: { ...key, points, correct: won ? 1 : 0 },
        update: { points: { increment: points }, correct: { increment: won ? 1 : 0 } },
      });
    });
  }
}
