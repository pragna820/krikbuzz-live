import { API } from '../config.js';
import { useState } from 'react';
import { useAuth } from '../auth.jsx';

export default function AskMatch() {
  const { session, save } = useAuth();
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  if (!session) return null;

  async function ask(event) {
    event.preventDefault();
    setBusy(true);
    setReply('Thinking…');
    try {
      const res = await fetch(`${API}/api/matches/demo/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ question }),
      });
      if (res.status === 401) save(null);
      const data = await res.json();
      setReply(data.answer ?? data.error);
    } catch {
      setReply('Cannot reach the server. Please try again.');
    }
    setBusy(false);
  }

  return (
    <div className="space-y-3 border-t border-emerald-800 pt-4">
      <h2 className="text-lg font-bold">Ask the match</h2>
      <form onSubmit={ask} className="flex gap-2">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={200}
          required
          aria-label="Question about the match"
          placeholder="Who has scored the most runs?"
          className="min-w-0 flex-1 rounded-lg bg-white p-3 text-gray-900"
        />
        <button disabled={busy} className="rounded-lg bg-amber-400 px-5 font-bold text-emerald-950 disabled:opacity-60">
          Ask
        </button>
      </form>
      {reply && <p role="status">{reply}</p>}
    </div>
  );
}
