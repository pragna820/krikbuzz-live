export const isLegal = (ball) => ball.extraType !== 'wide' && ball.extraType !== 'noball';

export const oversText = (legalBalls) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

export const runRate = (runs, legalBalls) => (legalBalls ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0);

// Picks a realistic outcome. random() returns a number from 0 up to 1.
export function randomOutcome(random = Math.random) {
  const ball = { batterRuns: 0, extraRuns: 0, extraType: null, isWicket: false };
  const r = random();
  if (r < 0.04) return { ...ball, extraRuns: 1, extraType: 'wide' };
  if (r < 0.06) return { ...ball, batterRuns: [0, 1, 4][Math.floor(random() * 3)], extraRuns: 1, extraType: 'noball' };
  if (r < 0.11) return { ...ball, isWicket: true };
  if (r < 0.13) return { ...ball, extraRuns: random() < 0.85 ? 1 : 4, extraType: 'bye' };
  if (r < 0.15) return { ...ball, extraRuns: random() < 0.85 ? 1 : 2, extraType: 'legbye' };
  const table = [[0.43, 0], [0.76, 1], [0.84, 2], [0.85, 3], [0.95, 4], [1, 6]];
  const s = random();
  return { ...ball, batterRuns: table.find(([limit]) => s < limit)[1] };
}

export const isInningsOver = ({ runs, wickets, legalBalls }, target) =>
  wickets >= 10 || legalBalls >= 120 || (target != null && runs >= target);

// Replays an innings' balls to find who is on strike for the next ball.
export function crease(balls, players) {
  return atCrease(balls, players)[0];
}

// The same replay, returning [striker, nonStriker].
export function atCrease(balls, players) {
  let [striker, other, next, legal] = [0, 1, 2, 0];
  for (const ball of balls) {
    if (ball.isWicket) striker = next++;
    // Byes and leg byes are run by the batters, so they can change the strike too.
    const ran = ball.batterRuns + (['bye', 'legbye'].includes(ball.extraType) ? ball.extraRuns : 0);
    if (ran % 2 === 1) [striker, other] = [other, striker];
    if (isLegal(ball) && ++legal % 6 === 0) [striker, other] = [other, striker];
  }
  return [players[striker], players[other]].filter(Boolean);
}
