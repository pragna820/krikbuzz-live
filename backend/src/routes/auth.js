import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

const text = (value) => (typeof value === 'string' ? value.trim() : '');

// Sends back a login token and safe user details (never the password hash).
function session({ id, name, email, role }) {
  const token = jwt.sign({ id, name, role }, process.env.JWT_SECRET, { expiresIn: '1d' });
  return { token, user: { id, name, email, role } };
}

export default function authRoutes(db) {
  const router = Router();

  router.post('/signup', async (req, res) => {
    const body = req.body ?? {};
    const name = text(body.name);
    const email = text(body.email).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!name || name.length > 40) return res.status(400).json({ error: 'Name must be 1-40 characters' });
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email' });
    // bcrypt only reads the first 72 bytes of a password.
    if (password.length < 8 || Buffer.byteLength(password) > 72)
      return res.status(400).json({ error: 'Password must be 8-72 characters' });

    const passwordHash = await bcrypt.hash(password, 10);
    try {
      // The role is not taken from the request, so nobody can sign up as an admin.
      const user = await db.user.create({ data: { name, email, passwordHash } });
      res.status(201).json(session(user));
    } catch (error) {
      if (error.code === 'P2002') return res.status(409).json({ error: 'That email is already registered' });
      throw error;
    }
  });

  router.post('/login', async (req, res) => {
    const body = req.body ?? {};
    const email = text(body.email).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    const user = email ? await db.user.findUnique({ where: { email } }) : null;
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) return res.status(401).json({ error: 'Wrong email or password' });
    res.json(session(user));
  });

  return router;
}
