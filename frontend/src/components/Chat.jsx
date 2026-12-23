import { API } from '../config.js';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth.jsx';

export default function Chat({ messages }) {
  const { session, save } = useAuth();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef(null);

  // Keep the newest message in view.
  useEffect(() => {
    list.current.scrollTop = list.current.scrollHeight;
  }, [messages]);

  async function remove(id) {
    setError('');
    try {
      const res = await fetch(`${API}/api/matches/demo/chat/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (res.status === 401) save(null);
      else if (!res.ok) setError((await res.json()).error);
    } catch {
      setError('Cannot reach the server. Please try again.');
    }
  }

  async function send(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${API}/api/matches/demo/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ text }),
      });
      if (res.status === 401) save(null);
      else if (res.ok) setText('');
      else setError((await res.json()).error);
    } catch {
      setError('Cannot reach the server. Please try again.');
    }
    setBusy(false);
  }

  return (
    <div className="space-y-3 border-t border-emerald-800 pt-4">
      <h2 className="text-lg font-bold">Fan chat</h2>
      <ul ref={list} className="max-h-96 space-y-3 overflow-y-auto">
        {messages.length === 0 && <li className="text-emerald-200">No messages yet. Say hello!</li>}
        {messages.map((m) => (
          <li key={m.id} className="flex gap-3 break-words">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400 font-bold text-emerald-950">
              {m.name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
            <span className="font-bold text-emerald-300">{m.name}:</span> {m.text}
            <time dateTime={m.createdAt} className="ml-2 text-sm text-emerald-400">
              {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </time>
            {session?.user.role === 'ADMIN' && (
              <button onClick={() => remove(m.id)} className="ml-3 text-red-300 underline">
                Delete
              </button>
            )}
            </div>
          </li>
        ))}
      </ul>
      {session ? (
        <form onSubmit={send} className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={200}
            required
            aria-label="Message"
            placeholder="Type a message"
            className="min-w-0 flex-1 rounded-lg bg-white p-3 text-gray-900"
          />
          <button disabled={busy} className="rounded-lg bg-amber-400 px-5 font-bold text-emerald-950 disabled:opacity-60">
            Send
          </button>
        </form>
      ) : (
        <p>
          <Link to="/login" className="underline">Log in</Link> to chat.
        </p>
      )}
      {error && <p role="alert" className="text-amber-300">{error}</p>}
    </div>
  );
}
