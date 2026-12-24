# Krikbuzz Live

A real-time cricket match centre: live score, ball-by-ball commentary, run predictions, leaderboard, fan chat and an AI match assistant, built around an automatic demo match (`demo`).

## Architecture

```
React + Vite + Tailwind  ──REST /api──►  Express  ──Prisma──►  PostgreSQL
                         ◄──WebSocket──     │
                                            ├── cricket simulator (a ball every 2.5 s)
                                            └── Groq AI (commentary, ask, moderation)
```

Each ball is saved with an increasing `seq`, then sent to viewers. A client that reconnects with `since=seq` receives the missed balls in order before new ones.

## Folders

| Path | What it holds |
| --- | --- |
| `backend/src/routes` | REST endpoints |
| `backend/src/services` | Scoring, predictions, chat rules, AI |
| `backend/src/simulator` | The demo match |
| `backend/src/realtime` | WebSockets |
| `backend/src/middleware` | Login and role checks |
| `backend/prisma` | Database schema |
| `backend/tests` | Automated tests |
| `frontend/src/pages`, `components` | Screens and their parts |
| `frontend/src/hooks` | Live connection with reconnect |

## Run it on your computer

```
cd backend
npm install
# copy .env.example to .env and fill it in
npx prisma generate
npx prisma db push
npm run dev
```

In a second terminal:

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Tests: `node --test` inside `backend`.

To make an account an admin: `node --env-file=.env scripts/make-admin.js you@example.com`

## API

| Method and path | Login |
| --- | --- |
| `GET /api/health` | No |
| `POST /api/auth/signup`, `POST /api/auth/login` | No |
| `GET /api/matches` | No |
| `GET /api/matches/:id/balls?since=seq` | No |
| `GET /api/matches/:id/leaderboard` | No |
| `GET /api/matches/:id/leaderboard/me` | Fan |
| `POST /api/matches/:id/predictions` | Fan |
| `POST /api/matches/:id/chat` | Fan |
| `POST /api/matches/:id/ask` | Fan |
| `POST /api/matches/:id/simulate` | Admin |
| `GET /api/matches/:id/stats`, `/activity` | Admin |

Prediction body: `{ "innings": 1, "over": 5, "bucket": "6-10" }` (`0-5`, `6-10` or `11+`). Exact range: 10 points, neighbouring range: 3, otherwise 0.

WebSocket: `/ws?matchId=demo&since=seq` (balls), `/ws/chat?matchId=demo` (chat).

## Database

`User`, `Match`, `Innings`, `Ball`, `Commentary`, `Prediction`, `Score`, `ChatMessage`: see `backend/prisma/schema.prisma`. Batting and bowling figures are worked out from `Ball`, so they cannot drift from the delivery history.

## Speed test

With the backend running: `node scripts/load-test.js` inside `backend` connects 50 viewers for 30 seconds and reports gaps and delay.

## Scaling

This runs as one backend instance and has not been tested at large scale. For many users: share balls and chat between instances with Redis Pub/Sub behind a load balancer, pool database connections, cache the score and scorecard instead of reading them for each request, and paginate history. The likely bottlenecks are WebSocket fan-out, database connections and the AI quota.

## Deploy

**Database (Neon):** create a project and copy its connection string.

**Backend (Render, Web Service):** root directory `backend`, build command `npm install && npx prisma generate`, start command `npm start`. Set `DATABASE_URL`, `JWT_SECRET`, `GROQ_API_KEY` and `CLIENT_ORIGIN`.

**Frontend (Vercel):** root directory `frontend`, preset Vite. Set `VITE_API_URL` to the Render address. Then set Render's `CLIENT_ORIGIN` to the Vercel address, with no slash at the end.

Run only one backend against a database, or two simulators will compete.

## Known limits

- ## Speed test
50 viewers on the live backend, 30 seconds, run from my computer. Two runs after the last speed change: worst delay 268 ms and 133 ms, no missed or out-of-order balls.

## Known limits
- AI writes commentary for only a few balls because of the free plan. Other balls use a line built from the ball data.
- When the daily AI limit is used up, chat messages are blocked and "Ask the match" may not answer some questions.
- The free server sleeps when unused, so the demo match pauses.
- After 5 wrong passwords, that email cannot log in for 15 minutes.
- Redis scaling, AI innings summary and bonus features are not built.
