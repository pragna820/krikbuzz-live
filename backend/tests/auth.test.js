import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { requireAuth, requireRole } from '../src/middleware/auth.js';

process.env.JWT_SECRET = 'test-only-secret';

// An in-memory stand-in for the User table, so tests never touch your real data.
const users = [];
const db = {
  user: {
    create: async ({ data }) => {
      if (users.some((u) => u.email === data.email)) throw Object.assign(new Error(), { code: 'P2002' });
      const user = { id: String(users.length + 1), role: 'FAN', ...data };
      users.push(user);
      return user;
    },
    findUnique: async ({ where }) => users.find((u) => u.email === where.email) ?? null,
  },
};

async function start(app) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return { server, url: `http://localhost:${server.address().port}` };
}

const post = (url, body) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('signup and login', async (t) => {
  const { server, url } = await start(createApp(db));
  t.after(() => server.close());
  const fan = { name: 'Asha', email: 'asha@example.com', password: 'password123', role: 'ADMIN' };

  const signup = await post(`${url}/api/auth/signup`, fan);
  assert.equal(signup.status, 201);
  assert.equal((await signup.json()).user.role, 'FAN');
  assert.notEqual(users[0].passwordHash, fan.password);

  assert.equal((await post(`${url}/api/auth/signup`, fan)).status, 409);
  assert.equal((await post(`${url}/api/auth/signup`, {})).status, 400);
  assert.equal((await post(`${url}/api/auth/login`, fan)).status, 200);
  assert.equal((await post(`${url}/api/auth/login`, { ...fan, password: 'wrong-one' })).status, 401);
});

test('admin authorization', async (t) => {
  const app = express();
  app.get('/admin', requireAuth, requireRole('ADMIN'), (req, res) => res.json({ ok: true }));
  const { server, url } = await start(app);
  t.after(() => server.close());
  const get = (role) =>
    fetch(`${url}/admin`, {
      headers: role ? { Authorization: `Bearer ${jwt.sign({ role }, process.env.JWT_SECRET)}` } : {},
    });

  assert.equal((await get()).status, 401);
  assert.equal((await get('FAN')).status, 403);
  assert.equal((await get('ADMIN')).status, 200);
});

test('five wrong passwords lock the login for a while', async (t) => {
  const { server, url } = await start(createApp(db));
  t.after(() => server.close());
  const fan = { name: 'Ravi', email: 'ravi@example.com', password: 'password123' };
  await post(`${url}/api/auth/signup`, fan);
  const login = async (password) => (await post(`${url}/api/auth/login`, { ...fan, password })).status;

  for (let i = 0; i < 4; i++) assert.equal(await login('wrong'), 401);
  assert.equal(await login(fan.password), 200); // success clears the count
  for (let i = 0; i < 5; i++) assert.equal(await login('wrong'), 401);
  assert.equal(await login(fan.password), 429);
});
