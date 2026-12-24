import { API, WS } from '../config.js';
import { useEffect, useState } from 'react';

// Joins old and new chat messages without repeats, keeping the latest 50.
const merge = (old, next) =>
  [...new Map([...old, ...next].map((m) => [m.id, m])).values()]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-50);

// Keeps a WebSocket open and reconnects if it drops.
export default function useLiveMatch(matchId) {
  const [state, setState] = useState(null);
  const [connected, setConnected] = useState(false);
  const [chat, setChat] = useState([]);

  useEffect(() => {
    let closed = false;
    let lastSeq = null;
    const sockets = {};
    const retries = {};

    const show = (next) => {
      if (closed || !next) return;
      lastSeq = Math.max(lastSeq ?? 0, next.seq);
      setState((old) => (old && next.seq < old.seq ? old : next));
    };
    const load = (path, use) =>
      fetch(`${API}/api/matches/${matchId}/${path}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => !closed && data && use(data))
        .catch(() => {});

    // Opens a socket and reopens it if it drops.
    function connect(name, url, onOpen, onMessage) {
      const socket = new WebSocket(`${WS}${url()}`);
      sockets[name] = socket;
      socket.onopen = () => (closed ? socket.close() : onOpen());
      socket.onmessage = (event) => onMessage(JSON.parse(event.data));
      socket.onclose = () => {
        if (closed) return;
        if (name === 'balls') setConnected(false);
        retries[name] = setTimeout(() => connect(name, url, onOpen, onMessage), 2000);
      };
    }

    connect(
      'balls',
      () => `/ws?matchId=${matchId}` + (lastSeq === null ? '' : `&since=${lastSeq}`),
      () => {
        setConnected(true);
        load('state', show);
      },
      (ball) => {
        lastSeq = Math.max(lastSeq ?? 0, ball.seq);
      }
    );

    connect(
      'chat',
      () => `/ws/chat?matchId=${matchId}`,
      () =>
        load('chat', (rows) => {
          if (!rows.length) return;
          // The server's list wins, so messages deleted while offline disappear.
          const newest = rows.at(-1).createdAt;
          setChat((old) => merge(rows, old.filter((m) => m.createdAt > newest)));
        }),
      (message) => {
        if (message.type === 'state') show(message);
        if (message.type === 'chat') setChat((old) => merge(old, [message]));
        if (message.type === 'chat-delete') setChat((old) => old.filter((m) => m.id !== message.id));
      }
    );

    return () => {
      closed = true;
      Object.values(retries).forEach(clearTimeout);
      Object.values(sockets).forEach((s) => s.readyState === WebSocket.OPEN && s.close());
    };
  }, [matchId]);

  return { state, connected, chat };
}
