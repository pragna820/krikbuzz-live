export const label = (b) => {
  if (b.isWicket) return 'W';
  if (b.extraType === 'wide') return 'Wd';
  if (b.extraType === 'noball') return b.batterRuns ? `Nb+${b.batterRuns}` : 'Nb';
  if (b.extraType === 'bye') return `B${b.extraRuns}`;
  if (b.extraType === 'legbye') return `Lb${b.extraRuns}`;
  return b.batterRuns;
};

export const colour = (b) => {
  if (b.isWicket) return 'bg-red-600';
  if (b.batterRuns === 6) return 'bg-fuchsia-500';
  if (b.batterRuns === 4) return 'bg-amber-400 text-emerald-950';
  if (b.extraType) return 'bg-sky-600';
  return 'bg-emerald-700';
};

export const Ball = ({ ball }) => (
  <span className={`inline-flex h-10 min-w-10 shrink-0 items-center justify-center rounded-full px-2 font-bold ${colour(ball)}`}>
    {label(ball)}
  </span>
);

const short = (team) => team.split(' ').map((word) => word[0]).join('');

export default function Scoreboard({ state, connected }) {
  const { innings, first, target, result, teams, balls } = state;
  const need = target ? Math.max(target - innings.runs, 0) : 0;
  const left = 120 - innings.legalBalls;
  const needRate = left ? ((need * 6) / left).toFixed(2) : '-';
  const { partnership } = state.scorecard;
  const over = balls.filter((b) => b.over === balls.at(-1).over);

  return (
    <div className="overflow-hidden rounded-3xl border border-emerald-700 bg-emerald-900 shadow-2xl">
      <div className="flex items-center justify-between bg-emerald-800 px-5 py-2">
        <span>{teams.join(' vs ')}</span>
        <span className={`font-bold ${connected ? 'text-red-400' : 'text-amber-300'}`} role="status">
          {connected ? '● LIVE' : 'Reconnecting…'}
        </span>
      </div>
      <div className="space-y-4 p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-400 font-score text-2xl text-emerald-950">
            {short(innings.battingTeam)}
          </span>
          <div>
            <h1 className="text-xl font-bold">{innings.battingTeam}</h1>
            <p className="text-emerald-300">
              {target ? 'Chasing' : 'Batting first'}. Bowling: {teams.find((t) => t !== innings.battingTeam)}
            </p>
          </div>
        </div>
        <p className="font-score text-8xl leading-none tabular-nums">
          {innings.runs}<span className="text-5xl text-emerald-300">/{innings.wickets}</span>
        </p>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[
            ['Overs (of 20)', innings.overs],
            ['Runs per over', innings.runRate],
            target ? ['Target', target] : ['On course for', Math.round(innings.runRate * 20)],
          ].map(([name, value]) => (
            <div key={name} className="rounded-xl bg-emerald-950 p-2">
              <dt className="text-sm text-emerald-300">{name}</dt>
              <dd className="font-score text-3xl">{value}</dd>
            </div>
          ))}
        </dl>
        {result ? (
          <p className="text-xl font-bold text-amber-300">🏆 {result}</p>
        ) : target ? (
          <div className="space-y-1">
            <p className="text-lg font-bold text-amber-300">Needs {need} runs from {left} balls</p>
            <progress aria-label="Runs scored towards the target" value={innings.runs} max={target} className="h-3 w-full accent-amber-400" />
            <p>Needed per over: {needRate}. {first.team} made {first.runs}/{first.wickets}</p>
          </div>
        ) : null}
        {!result && <p>Partnership: <b>{partnership.runs}</b> runs from {partnership.balls} balls</p>}
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="shrink-0 text-emerald-300">This over</span>
          {over.map((b) => <Ball key={b.seq} ball={b} />)}
        </div>
      </div>
    </div>
  );
}
