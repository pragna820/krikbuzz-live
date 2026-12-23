import jwt from 'jsonwebtoken';

// Allows the request only if it carries a valid "Authorization: Bearer <token>" header.
export function requireAuth(req, res, next) {
  const [type, token] = (req.headers.authorization || '').split(' ');
  if (type !== 'Bearer' || !token) return res.status(401).json({ error: 'Please log in' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ error: 'Your login is invalid or has expired' });
  }
  next();
}

// Use after requireAuth, for example: requireRole('ADMIN')
export const requireRole = (role) => (req, res, next) =>
  req.user?.role === role ? next() : res.status(403).json({ error: 'You do not have permission' });
