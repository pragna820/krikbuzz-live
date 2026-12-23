import { Bot, MessageCircle, Radio, Target, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth.jsx';
import Scoreboard, { Ball } from '../components/Scoreboard.jsx';
import { API } from '../config.js';
import { useLive } from '../live.jsx';

const TILES = [
  ['/live', 'Live', Radio, 'bg-red-500'],
  ['/predictions', 'Predict', Target, 'bg-amber-500'],
  ['/leaderboard', 'Ranks', Trophy, 'bg-emerald-600'],
  ['/chat', 'Chat', MessageCircle, 'bg-sky-600'],
  ['/ask', 'Ask AI', Bot, 'bg-fuchsia-600'],
];

const Card = ({ title, to, more, children }) => (
  <div className="panel space-y-3">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-lg font-bold">{title}</h2>
      <Link to={to} className="text-sm text-amber-300 underline">{more}</Link>
    </div>
    {children}
  </div>
);

export default function Home() {
  const { session } = useAuth();
  const { state, connected, chat } = useLive();
  const [top, setTop] = useState(null);
  const seq = state?.seq;

  useEffect(() => {
    fetch(`${API}/api/matches/demo/leaderboard`)
      .then((res) => (res.ok ? res.json() : null))
      .then((rows) => rows && setTop(rows.slice(0, 3)))
      .catch(() => {});
  }, [seq]);

  if (!state?.innings || !state.balls.length)
    return <p className="panel mx-auto max-w-xl text-center">{connected ? 'Waiting for the match to start…' : 'Connecting…'}</p>;

  const { batting } = state.scorecard;
  const totals = [
    ['Fours', batting.reduce((n, p) => n + p.fours, 0)],
    ['Sixes', batting.reduce((n, p) => n + p.sixes, 0)],
    ['Wickets', state.innings.wickets],
  ];
  const best = [...batting].sort((a, b) => b.runs - a.runs)[0];

  return (
    <section className="mx-auto max-w-6xl space-y-4">
      <h1 className="font-score text-4xl">{session ? `Welcome, ${session.user.name}` : 'Feel every ball'}</h1>
      {/* Round shortcuts, like a phone app. */}
      <div className="grid grid-cols-5 gap-2">
        {TILES.map(([to, name, Icon, tint]) => (
          <Link key={to} to={to} className="flex flex-col items-center gap-2 rounded-2xl py-2 text-sm font-semibold hover:bg-emerald-900">
            <span className={`flex h-14 w-14 items-center justify-center rounded-2xl ${tint}`}><Icon aria-hidden="true" /></span>
            {name}
          </Link>
        ))}
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[3fr_2fr]">
        <Scoreboard state={state} connected={connected} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card title="Highlights" to="/live" more="Scorecard">
            <dl className="grid grid-cols-3 text-center">
              {totals.map(([name, value]) => (
                <div key={name}><dt className="text-sm text-emerald-300">{name}</dt><dd className="font-score text-3xl">{value}</dd></div>
              ))}
            </dl>
            {best && <p>Top batter: <b>{best.name}</b>, {best.runs} from {best.balls}</p>}
          </Card>
          <Card title="Recent balls" to="/live" more="All balls">
            <div className="flex flex-wrap gap-2">{state.balls.slice(-6).map((b) => <Ball key={b.seq} ball={b} />)}</div>
          </Card>
          <Card title="Top fans" to="/leaderboard" more="Leaderboard">
            {!top ? <p>Loading…</p> : !top.length ? <p>No scores yet.</p> : (
              <ol className="space-y-1">
                {top.map((r, i) => (
                  <li key={r.userId} className="flex justify-between gap-2"><span>{i + 1}. {r.name}</span><b>{r.points} pts</b></li>
                ))}
              </ol>
            )}
          </Card>
          <Card title="Fan chat" to="/chat" more="Join chat">
            {!chat.length ? <p>No messages yet. Say hello!</p> : (
              <ul className="space-y-1">
                {chat.slice(-3).map((m) => <li key={m.id} className="break-words"><b>{m.name}:</b> {m.text}</li>)}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </section>
  );
}
