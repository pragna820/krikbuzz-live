import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { matchState } from '../realtime/live.js';
import { askAI } from '../services/ai.js';
import { createLimiter } from '../services/chat.js';

const SYSTEM = 'Answer questions about this cricket demo match in at most 60 words of plain text. Use only the match data. If the answer is not there, say you do not know.';

// Totals are worked out here, because AI is unreliable at adding up.
function totals(balls) {
  const batters = {};
  const bowlers = {};
  for (const b of balls) {
    batters[b.batter] = (batters[b.batter] ?? 0) + b.batterRuns;
    bowlers[b.bowler] = (bowlers[b.bowler] ?? 0) + (b.isWicket ? 1 : 0);
  }
  return { batterRuns: batters, bowlerWickets: bowlers };
}

export default function askRoutes(db) {
  const router = Router();
  const allowed = createLimiter(1, 15000);

  router.post('/:id/ask', requireAuth, async (req, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!question || question.length > 200) return res.status(400).json({ error: 'Ask in 1-200 characters' });
    if (!allowed(req.user.id)) return res.status(429).json({ error: 'Wait a few seconds before asking again' });

    const { innings, first, target, result, balls } = await matchState(db, req.params.id);
    if (!innings) return res.status(404).json({ error: 'The match has not started yet' });
    const all = await db.ball.findMany({ where: { inningsId: innings.id } });
    const data = {
      battingNow: innings.battingTeam,
      score: `${innings.runs}/${innings.wickets} in ${innings.overs} of 20 overs`,
      runRate: innings.runRate,
      firstInnings: first,
      target,
      result,
      ...totals(all),
      recentBalls: balls.map((b) => [b.over, b.batter, b.bowler, b.batterRuns, b.extraType, b.isWicket ? 'out' : '']),
    };

    const answer = await askAI({
      model: 'openai/gpt-oss-120b',
      system: SYSTEM,
      user: `Match data: ${JSON.stringify(data)}\nQuestion: ${question}`,
      maxTokens: 700,
    });
    if (!answer) return res.status(503).json({ error: 'The AI is unavailable right now. Try again later.' });
    res.json({ answer });
  });

  return router;
}
