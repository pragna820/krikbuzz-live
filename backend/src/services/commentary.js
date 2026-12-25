import { askAI } from './ai.js';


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

const KINDS = ['wicket', 'six', 'four', 'runs', 'dot', 'wide', 'noball', 'byes'];
export function kindOf(b) {
  if (b.isWicket) return 'wicket';
  if (b.extraType === 'wide' || b.extraType === 'noball') return b.extraType;
  if (b.extraType) return 'byes';
  return b.batterRuns === 6 ? 'six' : b.batterRuns === 4 ? 'four' : b.batterRuns ? 'runs' : 'dot';
}

const SYSTEM = `You are a lively cricket commentator. Reply with JSON only: an object with the keys ${KINDS.join(', ')}.
Each key holds 8 different short remarks (at most 12 words) about that kind of ball. "runs" means one to three runs, "dot" means no run.
Write {batter} and {bowler} where a name goes. No numbers, no scores, no team names, nothing about earlier balls. Never count runs (no "single", "double" or "three"), and do not say where the ball went or how it was played.`;

// One remark is reused on many balls, so it must not count or mention other balls.
const CLAIMS = /\b(zero|one|two|three|four times|twice|single|double|triple|couple|brace|succession|again|another|consecutive|back.to.back|streak|hat.?trick|fifty|century|over)\b/i;

// Keeps only remarks with no digits and no unknown placeholders.
export function parseRemarks(reply) {
  try {
    const data = JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1));
    const pool = {};
    for (const kind of KINDS) {
      pool[kind] = (Array.isArray(data[kind]) ? data[kind] : []).filter(
        (line) => typeof line === 'string' && line.length <= 120 && !/\d|[{}]/.test(line.replace(/\{(batter|bowler)\}/g, '')) && !CLAIMS.test(line)
      );
    }
    return Object.values(pool).some((lines) => lines.length) ? pool : null;
  } catch {
    return null;
  }
}

// Every ball gets a line: the facts from the ball data, then a remark written by AI.
// The free limit cannot cover one request per ball, so one request writes a whole
// set of remarks in advance. The feed never waits for it.
export function createCommentator(db, live, { ask = askAI, now = Date.now } = {}) {
  let pool = null;
  let last = -Infinity;
  const load = async () => {
    last = now();
    const reply = await ask({ model: 'openai/gpt-oss-20b', system: SYSTEM, user: 'Write the remarks.', maxTokens: 2500 });
    pool = (reply && parseRemarks(reply)) || pool;
  };

  return async function comment(ball) {
    // Ask when there are no remarks yet, and get a fresh set every six hours.
    if (live.viewers(ball.matchId) && now() - last >= (pool ? 6 * 3600000 : 600000)) {
      load().catch((error) => console.error('AI error:', error.message));
    }
    const lines = pool?.[kindOf(ball)] ?? [];
    const remark = lines.length
      ? lines[(ball.seq ?? 0) % lines.length].replaceAll('{batter}', ball.batter).replaceAll('{bowler}', ball.bowler)
      : '';
    await db.commentary.create({ data: { ballId: ball.id, text: `${ballLine(ball)} ${remark}`.trim().slice(0, 300) } });
  };
}
