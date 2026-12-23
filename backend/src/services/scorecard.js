import { isLegal } from './scoring.js';

const perOver = (runs, legal) => (legal ? Number(((runs * 6) / legal).toFixed(2)) : 0);

// Batting, bowling and partnership figures from the balls of one innings (oldest first).
// "atCrease" is [striker, nonStriker], so both show even before facing a ball.
export function scorecard(balls, atCrease = []) {
  const batting = new Map();
  const bowling = new Map();
  const overs = new Map();
  let partnership = { runs: 0, balls: 0 };
  const batter = (name) => {
    if (!batting.has(name)) batting.set(name, { name, runs: 0, balls: 0, fours: 0, sixes: 0, out: false });
    return batting.get(name);
  };

  for (const ball of balls) {
    const bat = batter(ball.batter);
    bat.runs += ball.batterRuns;
    if (ball.extraType !== 'wide') bat.balls += 1;
    if (ball.batterRuns === 4) bat.fours += 1;
    if (ball.batterRuns === 6) bat.sixes += 1;
    if (ball.isWicket) bat.out = true;

    const bowl = bowling.get(ball.bowler) ?? { name: ball.bowler, legal: 0, runs: 0, wickets: 0, maidens: 0 };
    bowling.set(ball.bowler, bowl);
    // Byes and leg byes are not the bowler's fault, so they are not charged to him.
    const charged = ball.batterRuns + (isLegal(ball) ? 0 : ball.extraRuns);
    bowl.runs += charged;
    if (isLegal(ball)) bowl.legal += 1;
    if (ball.isWicket) bowl.wickets += 1;

    const over = overs.get(ball.over) ?? { legal: 0, runs: 0 };
    overs.set(ball.over, over);
    over.runs += charged;
    if (isLegal(ball)) over.legal += 1;
    if (over.legal === 6 && over.runs === 0 && isLegal(ball)) bowl.maidens += 1;

    partnership.runs += ball.batterRuns + ball.extraRuns;
    if (ball.extraType !== 'wide') partnership.balls += 1;
    if (ball.isWicket) partnership = { runs: 0, balls: 0 };
  }
  atCrease.forEach(batter);

  return {
    batting: [...batting.values()].map((b) => ({
      ...b,
      strikeRate: b.balls ? Number(((b.runs * 100) / b.balls).toFixed(1)) : 0,
      onStrike: b.name === atCrease[0],
    })),
    bowling: [...bowling.values()].map(({ legal, ...b }) => ({
      ...b,
      overs: `${Math.floor(legal / 6)}.${legal % 6}`,
      economy: perOver(b.runs, legal),
    })),
    partnership,
  };
}
