import { askAI } from './ai.js';

const SYSTEM = 'Summarise this cricket innings in one sentence of at most 30 words. Use only the facts given. Plain text.';
const best = (totals) => [...totals].sort((a, b) => b[1] - a[1])[0];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Three highlights, counted by code so the numbers come from the stored balls.
export function highlights(balls) {
  const bat = new Map(), wickets = new Map(), overs = new Map();
  for (const b of balls) {
    bat.set(b.batter, (bat.get(b.batter) ?? 0) + b.batterRuns);
    if (b.isWicket) wickets.set(b.bowler, (wickets.get(b.bowler) ?? 0) + 1);
    overs.set(b.over, (overs.get(b.over) ?? 0) + b.batterRuns + b.extraRuns);
  }
  const [batter, runs] = best(bat);
  const bowler = best(wickets);
  const [over, inOver] = best(overs);
  return [
    `Top batter: ${batter} with ${plural(runs, 'run')}.`,
    bowler ? `Top bowler: ${bowler[0]} with ${plural(bowler[1], 'wicket')}.` : 'No wickets fell.',
    `Biggest over: over ${over} with ${plural(inOver, 'run')}.`,
  ];
}

// Built once for each finished innings. AI adds one sentence, without holding anything up.
export function createSummariser({ ask = askAI, now = Date.now } = {}) {
  const cache = new Map();
  let day = '', count = 0;
  return async function summarise(db, innings) {
    if (cache.has(innings.id)) return cache.get(innings.id);
    const balls = await db.ball.findMany({ where: { inningsId: innings.id }, orderBy: { seq: 'asc' } });
    if (!balls.length) return null;
    const summary = { team: innings.battingTeam, score: `${innings.runs}/${innings.wickets}`, highlights: highlights(balls), text: null };
    cache.set(innings.id, summary);

    const today = new Date(now()).toISOString().slice(0, 10);
    if (today !== day) [day, count] = [today, 0];
    if (count < 5) { // a small share of the free limit, so chat keeps the rest
      count += 1;
      const facts = `${summary.team} scored ${summary.score}. ${summary.highlights.join(' ')}`;
      ask({ model: 'openai/gpt-oss-20b', system: SYSTEM, user: facts, maxTokens: 400 })
        .then((text) => {
          // A sentence with a number that is not in the facts is thrown away.
          const known = new Set(facts.match(/\d+/g));
          if (text && (text.match(/\d+/g) ?? []).every((n) => known.has(n))) summary.text = text.slice(0, 300);
        })
        .catch(() => {});
    }
    return summary;
  };
}
