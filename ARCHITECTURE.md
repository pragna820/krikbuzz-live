# Architecture

```
React website (Vercel)
   |  HTTPS API + WebSocket
Express server (Render)  ---  Groq AI
   |  Prisma
PostgreSQL (Neon)
```

## Parts
- `backend/src/simulator`: bowls the demo match and saves each ball with the next `seq` number.
- `backend/src/realtime`: WebSocket hub. Sends each ball to every viewer.
- `backend/src/routes`: auth, matches, predictions, chat and ask APIs.
- `backend/src/services`: scoring, predictions, moderation, commentary, summary.
- `frontend/src`: pages, components and the live-match hook.

## Data model
- **User**: name, email, password hash, role (fan or admin).
- **Match**: teams and the last `seq` used.
- **Innings**: batting team, runs, wickets, legal balls. Belongs to a match.
- **Ball**: `seq`, over, batter, bowler, runs, extras, wicket. Belongs to an innings.
- **Commentary**: one line for a ball.
- **Prediction**: a fan's run range for one over, and its points.
- **Score**: a fan's total points.
- **ChatMessage**: text, fan and match.

## Trade-offs
- One server: simple and free, but no scaling across instances.
- Plain `ws`: small, so reconnect and replay are handled by our own code.
- Batch AI remarks: fits the free limit, but is not written fresh for each ball.
- Moderation blocks when AI is down: safer, but chat stops.
- Free hosting: the server sleeps, and the match pauses.

## Reconnecting
The client sends the last `seq` it received. The server sends every later ball from the database, in order, before live ones.

## AI, and its limits
- Code, not AI, calculates scores, points and highlights.
- Commentary: facts from the ball data, plus a remark written in batches by AI.
- Chat moderation blocks the message if the AI is unavailable.
- Ask the Match gives the AI stored match data only. This lowers the risk of invented numbers but cannot guarantee it.
- The free AI plan has a daily limit.

## At 100,000 fans
There is one free server, so WebSocket connections would break first. It would need several servers and Redis pub/sub. These are not built.

## How it was built
Most of the code was written with an AI assistant (Claude). I set up the services, tested features in the browser and deployed it.
