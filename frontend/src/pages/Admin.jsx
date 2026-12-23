import { API } from '../config.js';
import { useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';
import AdminControls from '../components/AdminControls.jsx';
import { useLive } from '../live.jsx';

export default function Admin() {
  const { session } = useAuth();
  const { state } = useLive();
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState(null);
  const admin = session?.user.role === 'ADMIN';

  useEffect(() => {
    if (!admin) return;
    fetch(`${API}/api/matches/demo/stats`, { headers: { Authorization: `Bearer ${session.token}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setStats(data))
      .catch(() => {});
    fetch(`${API}/api/matches/demo/activity`, { headers: { Authorization: `Bearer ${session.token}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setActivity(data))
      .catch(() => {});
  }, [admin, state?.seq]);

  if (!admin) return <p className="text-center">This page is for admins only.</p>;

  return (
    <section className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Admin dashboard</h1>
      <AdminControls />
      {stats ? (
        <dl className="grid grid-cols-2 gap-3">
          {Object.entries(stats).map(([name, value]) => (
            <div key={name} className="rounded-lg bg-emerald-900 p-3">
              <dt className="text-emerald-300">{name}</dt>
              <dd className="text-2xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>Loading statistics…</p>
      )}
      {activity && (
        <div className="panel space-y-2">
          <h2 className="text-lg font-bold">Recent chat</h2>
          {!activity.messages.length && <p>No messages yet.</p>}
          {activity.messages.map((m) => <p key={m.id} className="break-words"><b>{m.name}:</b> {m.text}</p>)}
          <h2 className="pt-2 text-lg font-bold">Blocked by moderation</h2>
          {!activity.blocked.length && <p>Nothing blocked since the server started.</p>}
          {activity.blocked.map((b) => <p key={b.at}>{b.name}, {new Date(b.at).toLocaleTimeString()}</p>)}
        </div>
      )}
    </section>
  );
}
