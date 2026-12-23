import { API } from '../config.js';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth.jsx';

const API_NAMES = { LOW: '0-5', MEDIUM: '6-10', HIGH: '11+' };
const RANGES = { LOW: '0–5 runs', MEDIUM: '6–10 runs', HIGH: '11+ runs' };

export default function Predictions({ seq }) {
  const { session, save } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(0);
  const token = session?.token;

  // Reload after every ball and after sending a prediction.
  useEffect(() => {
    if (!token) return;
    let stale = false;
    fetch(`${API}/api/matches/demo/predictions/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        if (res.status === 401) save(null);
        return res.ok ? res.json() : null;
      })
      .then((next) => !stale && next && setData(next))
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [token, seq, sent]);

  if (!session)
    return (
      <p>
        <Link to="/login" className="underline">Log in</Link> to predict the next over and win points.
      </p>
    );
  if (!data) return null;

  const { open, mine } = data;
  const picked = open && mine.find((p) => p.inningsId === open.inningsId && p.over === open.over);

  async function predict(bucket) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${API}/api/matches/demo/predictions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ innings: open.innings, over: open.over, bucket: API_NAMES[bucket] }),
      });
      if (!res.ok) setError((await res.json()).error);
    } catch {
      setError('Cannot reach the server. Please try again.');
    }
    setBusy(false);
    setSent((n) => n + 1);
  }

  return (
    <div className="space-y-3 border-t border-emerald-800 pt-4">
      <h2 className="text-lg font-bold">
        {open ? `How many runs in over ${open.over}?` : 'Predictions open again soon'}
      </h2>
      {open && (
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(RANGES).map(([bucket, text]) => (
            <button
              key={bucket}
              onClick={() => predict(bucket)}
              disabled={busy || Boolean(picked)}
              className={`rounded-lg p-3 font-bold ${
                picked?.bucket === bucket ? 'bg-amber-400 text-emerald-950' : 'bg-emerald-800 disabled:opacity-50'
              }`}
            >
              {text}
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-amber-300">{error}</p>}
      {mine.length > 0 && (
        <ul className="text-emerald-200">
          {mine.map((p) => (
            <li key={p.id}>
              {p.innings.battingTeam}, over {p.over}: {RANGES[p.bucket]}.{' '}
              {p.points === null ? 'Waiting' : p.points === 10 ? 'Correct, +10' : p.points ? `Close, +${p.points}` : 'No points'}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
