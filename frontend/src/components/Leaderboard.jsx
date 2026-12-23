import { useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';
import { API } from '../config.js';

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' };
const TOP = { 1: 'border-amber-400 bg-amber-400/20', 2: 'border-slate-300 bg-slate-300/15', 3: 'border-orange-400 bg-orange-400/15' };

export default function Leaderboard({ seq }) {
  const { session } = useAuth();
  const [rows, setRows] = useState(null);
  const [mine, setMine] = useState(null);
  const [failed, setFailed] = useState(false);
  const token = session?.token;

  useEffect(() => {
    let stale = false;
    const get = (path, options) =>
      fetch(`${API}/api/matches/demo/${path}`, options).then((res) => (res.ok ? res.json() : Promise.reject()));
    get('leaderboard')
      .then((next) => !stale && (setRows(next), setFailed(false)))
      .catch(() => !stale && setFailed(true));
    if (!token) setMine(null);
    else
      get('leaderboard/me', { headers: { Authorization: `Bearer ${token}` } })
        .then((next) => !stale && setMine(next))
        .catch(() => {});
    return () => {
      stale = true;
    };
  }, [seq, token]);

  if (!rows) return <p>{failed ? 'Could not load the leaderboard. Retrying with the next ball.' : 'Loading the leaderboard…'}</p>;

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-bold">Leaderboard</h2>
      {mine && (
        <p className="rounded-xl border border-amber-400 p-3">
          {mine.me ? (
            <>Your rank: <b>#{mine.me.rank}</b> of {mine.players}, with {mine.me.points} points</>
          ) : (
            'Make a prediction to get your rank.'
          )}
        </p>
      )}
      {!rows.length && <p className="text-emerald-200">No scores yet. Make the first prediction.</p>}
      <ol className="space-y-2">
        {rows.map((r) => (
          <li key={r.userId} className={`flex items-center gap-3 rounded-xl border p-3 ${TOP[r.rank] ?? 'border-emerald-800'}`}>
            <span className="w-8 text-center text-xl font-bold">{MEDALS[r.rank] ?? r.rank}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{r.name}{r.userId === mine?.me?.userId && ' (you)'}</p>
              <p className="text-sm text-emerald-200">{r.correct} of {r.total} correct, {r.accuracy}% accuracy</p>
            </div>
            <span className="font-score text-3xl">{r.points}<span className="text-base"> pts</span></span>
          </li>
        ))}
      </ol>
    </div>
  );
}
