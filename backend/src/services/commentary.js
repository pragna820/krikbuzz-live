import { askAI } from './ai.js';

const SYSTEM = 'You are a lively cricket commentator. Write one sentence of at most 25 words about this ball. Use only the facts given. Plain text.';

// A line built from the ball data, used whenever AI is not.
export function ballLine(b) {
  const who = `${b.bowler} to ${b.batter}`;
  if (b.isWicket) return `${who}: OUT! ${b.batter} has to go.`;
  if (b.extraType === 'wide') return `${who}: wide ball, one extra run.`;
  if (b.extraType === 'noball') return `${who}: no ball, ${b.batterRuns} off the bat and one extra.`;
  if (b.extraType === 'bye' || b.extraType === 'legbye')
    return `${who}: ${b.extraRuns} ${b.extraType === 'bye' ? 'bye' : 'leg bye'}${b.extraRuns > 1 ? 's' : ''}.`;
  if (b.batterRuns === 6) return `${who}: SIX!`;
  if (b.batterRuns === 4) return `${who}: FOUR!`;
  if (b.batterRuns === 0) return `${who}: no run.`;
  return `${who}: ${b.batterRuns} ${b.batterRuns === 1 ? 'run' : 'runs'}.`;
}

// Stores one line for every ball. The free AI limit is small, so AI writes only
// wickets, fours and sixes, while someone is watching, at most once in ten minutes.
export function createCommentator(db, live, { ask = askAI, now = Date.now } = {}) {
  let last = -Infinity;
  let day = '';
  let count = 0;
  return async function comment(ball) {
    let text = null;
    const special = ball.isWicket || ball.batterRuns >= 4;
    const today = new Date(now()).toISOString().slice(0, 10);
    if (today !== day) [day, count] = [today, 0];
    // At most 10 a day, so the free AI quota is left for chat moderation.
    if (special && count < 10 && live.viewers(ball.matchId) && now() - last >= 600000) {
      last = now();
      count += 1;
      text = await ask({
        model: 'openai/gpt-oss-20b',
        system: SYSTEM,
        user: `${ballLine(ball)} Over ${ball.over}, ball ${ball.ballInOver}.`,
        maxTokens: 400,
      });
    }
    await db.commentary.create({ data: { ballId: ball.id, text: (text || ballLine(ball)).slice(0, 300) } });
  };
}
