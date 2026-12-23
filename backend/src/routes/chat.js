import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { checkMessage, createLimiter } from '../services/chat.js';
import { recordBlocked } from '../services/activity.js';
import { moderate } from '../services/moderation.js';

// Only safe details are sent to the browser.
const view = ({ id, text, createdAt }, name) => ({ id, name, text, createdAt });

export default function chatRoutes(db, broadcast) {
  const router = Router();
  const allowed = createLimiter(5, 10000);

  router.get('/:id/chat', async (req, res) => {
    const rows = await db.chatMessage.findMany({
      where: { matchId: req.params.id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json(rows.reverse().map((row) => view(row, row.user.name)));
  });

  router.post('/:id/chat', requireAuth, async (req, res) => {
    if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' });
    if (!allowed(req.user.id)) return res.status(429).json({ error: 'Too fast. At most 5 messages in 10 seconds.' });
    const { text, error, status } = checkMessage(req.body?.text);
    if (status === 422) recordBlocked(req.user.name);
    if (error) return res.status(status).json({ error });
    const verdict = await moderate(text);
    if (verdict === 'unavailable')
      return res.status(503).json({ error: 'The chat safety check is unavailable. Please try again shortly.' });
    if (verdict === 'block') {
      recordBlocked(req.user.name);
      return res.status(422).json({ error: 'Message blocked. Please keep the chat friendly.' });
    }

    const row = await db.chatMessage.create({ data: { userId: req.user.id, matchId: 'demo', text } });
    broadcast({ type: 'chat', matchId: 'demo', ...view(row, req.user.name) });
    res.status(201).json({ ok: true });
  });

  router.delete('/:id/chat/:messageId', requireAuth, requireRole('ADMIN'), async (req, res) => {
    const { id: matchId, messageId: id } = req.params;
    const { count } = await db.chatMessage.deleteMany({ where: { id, matchId } });
    if (!count) return res.status(404).json({ error: 'Message not found' });
    broadcast({ type: 'chat-delete', matchId, id });
    res.json({ ok: true });
  });

  return router;
}
