import { appendFileSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

// Adds a random JWT_SECRET to .env (only once) without printing it.
if (/^JWT_SECRET=/m.test(readFileSync('.env', 'utf8'))) {
  console.log('JWT_SECRET already exists');
} else {
  appendFileSync('.env', `\nJWT_SECRET=${randomBytes(32).toString('hex')}\n`);
  console.log('JWT_SECRET added to .env');
}
