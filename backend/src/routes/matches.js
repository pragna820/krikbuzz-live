import { Router } from 'express';
import { blocked, live } from '../services/activity.js';
import { matchState } from '../realtime/live.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { oversText, runRate } from '../services/scoring.js';

export default function matchRoutes(db, simulator) {
  const router = Router();

  router.get('/', async (req, res) => {
    const matches = await db.match.findMany({
      include: { innings: { orderBy: [{ cycle: 'desc' }, { number: 'desc' }], take: 2 } },
    });
    res.json(
      matches.map(({ innings, ...match }) => ({
        ...match,
        // Only the innings of the current demo cycle, newest first.
        innings: innings
          .filter((i) => i.cycle === innings[0].cycle)
          .map((i) => ({ ...i, overs: oversText(i.legalBalls), runRate: runRate(i.runs, i.legalBalls) })),
      }))
    );
  });

  router.get('/:id/state', async (req, res) => {
    res.json(await matchState(db, req.params.id));
  });

  router.get('/:id/balls', async (req, res) => {
    const since = Number(req.query.since ?? 0);
    if (!Number.isInteger(since) || since < 0) return res.status(400).json({ error: 'since must be 0 or more' });
    // Every ball after "since", read and sent 1000 at a time so a long match does not fill the memory.
    const read = (after) =>
      db.ball.findMany({ where: { matchId: req.params.id, seq: { gt: after } }, orderBy: { seq: 'asc' }, take: 1000 });
    let page = await read(since);
    res.type('json').write('{"balls":[');
    try {
      let comma = '';
      while (page.length && !res.destroyed) {
        res.write(comma + page.map((ball) => JSON.stringify({ type: 'ball', ...ball })).join(','));
        comma = ',';
        page = page.length === 1000 ? await read(page.at(-1).seq) : [];
      }
      res.end(']}');
    } catch (error) {
      console.error(error);
      res.destroy(); // a cut connection, so a half list is never taken as complete
    }
  });

  router.get('/:id/simulate', requireAuth, requireRole('ADMIN'), (req, res) => {
    res.json({ running: simulator.running });
  });

  router.get('/:id/stats', requireAuth, requireRole('ADMIN'), async (req, res) => {
    const matchId = req.params.id;
    const [balls, wickets, sixes, fours, predictions, messages, fans, correct] = await Promise.all([
      db.ball.count({ where: { matchId } }),
      db.ball.count({ where: { matchId, isWicket: true } }),
      db.ball.count({ where: { matchId, batterRuns: 6 } }),
      db.ball.count({ where: { matchId, batterRuns: 4 } }),
      db.prediction.count({ where: { innings: { matchId } } }),
      db.chatMessage.count({ where: { matchId } }),
      db.user.count({ where: { role: 'FAN' } }),
      db.prediction.count({ where: { points: 10, innings: { matchId } } }),
    ]);
    res.json({
      'Balls bowled': balls,
      Wickets: wickets,
      Sixes: sixes,
      Fours: fours,
      Predictions: predictions,
      'Chat messages': messages,
      'Registered fans': fans,
      'Correct predictions': correct,
      'Screens watching now': live.viewers(matchId),
      'Messages blocked since restart': blocked.count,
    });
  });

  router.get('/:id/activity', requireAuth, requireRole('ADMIN'), async (req, res) => {
    const messages = await db.chatMessage.findMany({
      where: { matchId: req.params.id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    res.json({
      messages: messages.map((m) => ({ id: m.id, name: m.user.name, text: m.text, at: m.createdAt })),
      blocked: blocked.recent,
    });
  });

  router.post('/:id/simulate', requireAuth, requireRole('ADMIN'), (req, res) => {
    if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' });
    const action = req.body?.action ?? 'start';
    if (!['start', 'stop'].includes(action)) return res.status(400).json({ error: 'action must be start or stop' });
    simulator[action]();
    res.json({ running: simulator.running });
  });

  return router;
}
