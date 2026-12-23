import express from 'express';
import cors from 'cors';
import health from './routes/health.js';
import authRoutes from './routes/auth.js';
import askRoutes from './routes/ask.js';
import chatRoutes from './routes/chat.js';
import matchRoutes from './routes/matches.js';
import predictionRoutes from './routes/predictions.js';

// The database is passed in, so tests can use a stand-in instead of the real one.
export function createApp(db, simulator, broadcast = () => {}) {
  const app = express();
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
  app.use(express.json({ limit: '10kb' }));

  app.use('/api/health', health);
  app.use('/api/auth', authRoutes(db));
  app.use('/api/matches', matchRoutes(db, simulator));

  app.use('/api/matches', predictionRoutes(db));

  app.use('/api/matches', chatRoutes(db, broadcast));

  app.use('/api/matches', askRoutes(db));

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));

  // Catches unexpected errors without showing internal details to users.
  app.use((error, req, res, next) => {
    const status = error.status || 500;
    if (status === 500) console.error(error);
    res.status(status).json({ error: status === 500 ? 'Something went wrong' : 'Invalid request' });
  });

  return app;
}
