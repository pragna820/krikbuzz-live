# Krikbuzz Live

A real-time cricket match centre: live score, ball-by-ball commentary, run predictions, leaderboard, fan chat and an AI match assistant, built around an automatic demo match (`demo`).

## Live
- Website: https://krikbuzz-live-sage.vercel.app
- Backend: https://krikbuzz-live-b3va.onrender.com

Sign up with any email to use all pages. The first load can take about a minute because the free server sleeps.

## Test login
Fan account: `testfan@example.com` / `Test@123`

## Feature status
| Requirement | Status |
|---|---|
| M1 Auth and roles | Done |
| M2 Live feed and scoreboard | Done |
| M3 Realtime and reconnect | Done. Live speed test below |
| M4 Predictions and leaderboard | Done |
| M5 Fan chat, rate limit, moderation | Done. Chat pauses when the AI limit is used up |
| M6a AI commentary | Partial: facts on every ball; AI remarks are written in batches and may be missing |
| M6b Ask the match | Done. One question per 15 seconds; depends on the AI limit |
| M7 Mobile UI and accessibility | Basics done. Not tested with a screen reader |
| G1 Redis scaling | Not built |
| G2 Innings summary | Done |
| Bonus | Not built |

## AI usage log
| Where AI helped | What was checked, and what was found |
|---|---|
| Claude wrote most of the code and docs | Features tried in the browser and on the live site |
| Chat moderation | An abusive message once got through; on retry it was blocked |
| API format | Did not match the brief at first; fixed |
| Commentary remarks | One claimed "three runs" for a single; counting words are now filtered |
| Speed | A live test showed delays over 1 second; the ball is now sent before the score is read |
| Not using AI | Scores, points, leaderboard and highlight numbers are code |

## Architecture
```
React + Vite + Tailwind  --REST /api-->  Express  --Prisma-->  PostgreSQL
                         <--WebSocket--     |
                                            |-- cricket simulator (a ball about every 2 s)
                                            |-- Groq AI (commentary, summary, ask, moderation)
```
Each ball is saved with an increasing `seq`, then sent to viewers. A client that reconnects with `since=seq` receives the missed balls in order before new ones. More in `ARCHITECTURE.md`.

## Folders
| Path | What it holds |
|---|---|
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
npx prisma migrate deploy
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
|---|---|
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
User, Match, Innings, Ball, Commentary, Prediction, Score, ChatMessage: see `backend/prisma/schema.prisma`. Batting and bowling figures are worked out from Ball, so they cannot drift from the delivery history.

## AI
- Commentary: every ball shows facts from the ball data. A remark written by AI is added when available. Remarks are written in batches, not one request per ball.
- Ask the Match is given stored match data only.
- Chat messages are checked by AI before they are shown.
- Scores, points and highlights are calculated by code.
- Most of the code was written with an AI assistant (Claude). I set up the services, tested features and deployed it.

## Speed test
50 viewers on the live backend for 30 seconds: all 50 connected, 15 balls each, no missed or out-of-order balls, worst delay 244 ms.

To repeat it: `node scripts/load-test.js wss://krikbuzz-live-b3va.onrender.com` inside `backend`.

## Scaling
This runs as one backend instance and has not been tested at large scale. For many users: share balls and chat between instances with Redis Pub/Sub behind a load balancer, pool database connections, cache the score instead of reading it for each request, and paginate history. The likely bottlenecks are WebSocket fan-out, database connections and the AI quota.

## Deploy
- Database (Neon): create a project and copy its connection string.
- Backend (Render Web Service): root directory `backend`, build command `npm install && npx prisma generate && npx prisma migrate deploy`, start command `node src/server.js`. Set `DATABASE_URL`, `JWT_SECRET`, `GROQ_API_KEY` and `CLIENT_ORIGIN`.
- Frontend (Vercel): root directory `frontend`, preset Vite. Set `VITE_API_URL` to the Render address. Then set Render's `CLIENT_ORIGIN` to the Vercel address, with no slash at the end.

Run only one backend against a database, or two simulators will compete.

## Known limits
- The free AI plan has a daily limit. When it is used up, commentary shows facts only, chat messages are blocked and Ask the Match may not answer some questions.
- The free server sleeps when unused, so the demo match pauses.
- After 5 wrong passwords, that email cannot log in for 15 minutes.
- Redis scaling and bonus features are not built.
