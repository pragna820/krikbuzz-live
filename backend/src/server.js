import { createServer } from 'node:http';
import { createApp } from './app.js';
import { live } from './services/activity.js';
import { db } from './db.js';
import { createLive } from './realtime/live.js';
import { createCommentator } from './services/commentary.js';
import { settle } from './services/predictions.js';
import { createSimulator } from './simulator/simulator.js';

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing from .env');

const port = process.env.PORT || 4000;

let publish = () => {};
let comment = async () => {};
const simulator = createSimulator(db, {
  onBall: (ball) => {
    publish(ball);
    comment(ball).catch((error) => console.error('Commentary failed:', error.message));
    settle(db).catch((error) => console.error('Scoring predictions failed (will retry):', error.message));
  },
});

const server = createServer(createApp(db, simulator, (message) => publish.chat(message)));
publish = createLive(server, db);
live.viewers = publish.viewers;
comment = createCommentator(db, publish);

server.listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
  simulator.start();
  console.log('Demo match simulator started');
});
