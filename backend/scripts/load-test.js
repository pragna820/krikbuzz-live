// Connects 50 viewers to a running backend and measures how quickly balls arrive.
// Usage: node scripts/load-test.js            (your computer)
//        node scripts/load-test.js wss://your-backend.onrender.com
const base = process.argv[2] ?? 'ws://localhost:4000';
const CLIENTS = 50;
const SECONDS = 30;
const delays = [];
const clients = [];

for (let i = 0; i < CLIENTS; i++) {
  const socket = new WebSocket(`${base}/ws?matchId=demo`);
  const client = { socket, seqs: [] };
  socket.onmessage = (event) => {
    const ball = JSON.parse(event.data);
    client.seqs.push(ball.seq);
    delays.push(Date.now() - Date.parse(ball.createdAt));
  };
  socket.onerror = () => console.log('A viewer could not connect. Is the backend running?');
  clients.push(client);
}

setTimeout(() => {
  const all = new Set(clients.flatMap((c) => c.seqs));
  const gaps = clients.filter((c) => c.seqs.some((seq, i) => i && seq !== c.seqs[i - 1] + 1)).length;
  const connected = clients.filter((c) => c.socket.readyState === 1).length;
  delays.sort((a, b) => a - b);
  console.log(`Viewers connected: ${connected} of ${CLIENTS}`);
  console.log(`Balls seen: ${all.size}. Fewest received by one viewer: ${Math.min(...clients.map((c) => c.seqs.length))}`);
  console.log(`Viewers with a gap or wrong order: ${gaps}`);
  if (delays.length)
    console.log(`Delay from ball created to received: middle ${delays[delays.length >> 1]} ms, worst ${delays.at(-1)} ms`);
  process.exit(0);
}, SECONDS * 1000);
