import { API } from '../config.js';
import { useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';

export default function AdminControls() {
  const { session, save } = useAuth();
  const [running, setRunning] = useState(null);
  const [error, setError] = useState('');
  const admin = session?.user.role === 'ADMIN';

  async function call(action) {
    setError('');
    try {
      const res = await fetch(`${API}/api/matches/demo/simulate`, {
        method: action ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
        body: action && JSON.stringify({ action }),
      });
      if (res.status === 401) return save(null);
      const data = await res.json();
      if (res.ok) setRunning(data.running);
      else setError(data.error);
    } catch {
      setError('Cannot reach the server. Please try again.');
    }
  }

  useEffect(() => {
    if (admin) call();
  }, [admin]);

  if (!admin) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-400 p-3">
      <p className="flex-1">Admin: the match is {running === null ? '…' : running ? 'playing' : 'paused'}.</p>
      <button
        onClick={() => call(running ? 'stop' : 'start')}
        disabled={running === null}
        className="rounded-lg bg-amber-400 px-4 py-2 font-bold text-emerald-950 disabled:opacity-60"
      >
        {running ? 'Pause match' : 'Start match'}
      </button>
      {error && <p role="alert" className="w-full text-amber-300">{error}</p>}
    </div>
  );
}
