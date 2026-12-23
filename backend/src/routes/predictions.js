import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { openOver } from '../services/predictions.js';

// The names used by the API, and how the database stores them.
const BUCKETS = { '0-5': 'LOW', '6-10': 'MEDIUM', '11+': 'HIGH' };

export default function predictionRoutes(db) {
  const router = Router();

  router.get('/:id/predictions/me', requireAuth, async (req, res) => {
    const mine = await db.prediction.findMany({
      where: { userId: req.user.id, innings: { matchId: req.params.id } },
      include: { innings: { select: { battingTeam: true } } },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    res.json({ open: await openOver(db, req.params.id), mine });
  });

  router.post('/:id/predictions', requireAuth, async (req, res) => {
    const { innings, over, bucket } = req.body ?? {};
    if (!Object.hasOwn(BUCKETS, bucket)) return res.status(400).json({ error: 'Choose a run range' });
    // The server decides which over is open, not the browser.
    const open = await openOver(db, req.params.id);
    if (!open || open.innings !== innings || open.over !== over)
      return res.status(409).json({ error: 'That over is now locked. Pick again.' });
    try {
      await db.prediction.create({ data: { userId: req.user.id, inningsId: open.inningsId, over, bucket: BUCKETS[bucket] } });
      res.status(201).json({ ok: true });
    } catch (error) {
      if (error.code === 'P2002') return res.status(409).json({ error: 'You already predicted this over' });
      throw error;
    }
  });

  // Every fan in order. Fans with the same points and correct guesses share a rank.
  async function ranking(matchId) {
    const [scores, counts] = await Promise.all([
      db.score.findMany({
        where: { matchId },
        include: { user: { select: { name: true } } },
        orderBy: [{ points: 'desc' }, { correct: 'desc' }, { userId: 'asc' }],
      }),
      // Only predictions whose over has finished count towards accuracy.
      db.prediction.groupBy({
        by: ['userId'],
        where: { points: { not: null }, innings: { matchId } },
        _count: { _all: true },
      }),
    ]);
    const totals = new Map(counts.map((c) => [c.userId, c._count._all]));
    let rank = 0;
    return scores.map((s, i) => {
      const above = scores[i - 1];
      if (!above || above.points !== s.points || above.correct !== s.correct) rank = i + 1;
      const total = totals.get(s.userId) ?? 0;
      return {
        rank,
        userId: s.userId,
        name: s.user.name,
        points: s.points,
        correct: s.correct,
        total,
        accuracy: total ? Math.round((s.correct * 100) / total) : 0,
      };
    });
  }

  router.get('/:id/leaderboard', async (req, res) => {
    res.json((await ranking(req.params.id)).slice(0, 10));
  });

  router.get('/:id/leaderboard/me', requireAuth, async (req, res) => {
    const rows = await ranking(req.params.id);
    res.json({ me: rows.find((r) => r.userId === req.user.id) ?? null, players: rows.length });
  });

  return router;
}
