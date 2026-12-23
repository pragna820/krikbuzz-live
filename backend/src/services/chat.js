const BLOCKED = /\b(idiot|stupid|loser|fuck\w*|shit\w*|bastard)\b/i;

// Returns { text } if the message is allowed, or { error, status } if not.
export function checkMessage(value) {
  const text = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  if (!text || text.length > 200) return { status: 400, error: 'Write 1-200 characters' };
  if (BLOCKED.test(text)) return { status: 422, error: 'Message blocked. Please keep the chat friendly.' };
  return { text };
}

// Allows each user "max" actions in any period of "windowMs".
export function createLimiter(max, windowMs) {
  const history = new Map();
  return (userId, now = Date.now()) => {
    const recent = (history.get(userId) ?? []).filter((time) => now - time < windowMs);
    const ok = recent.length < max;
    if (ok) recent.push(now);
    history.set(userId, recent);
    return ok;
  };
}
