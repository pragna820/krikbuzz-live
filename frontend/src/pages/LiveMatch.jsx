import Scoreboard, { Ball } from '../components/Scoreboard.jsx';
import Scorecard from '../components/Scorecard.jsx';
import OverGraph from '../components/OverGraph.jsx';
import { useLive } from '../live.jsx';

export default function LiveMatch() {
  const { state, connected } = useLive();

  if (!state) return <p className="text-center">{connected ? 'Loading the match…' : 'Connecting to the match…'}</p>;
  if (!state.innings || !state.balls.length) return <p className="text-center">Waiting for the first ball.</p>;

  return (
    <section className="mx-auto grid max-w-6xl items-start gap-4 lg:grid-cols-2">
      <div className="min-w-0 space-y-4">
      <Scoreboard state={state} connected={connected} />
      <OverGraph overs={state.overs} />
      {state.summary && (
        <div className="panel">
          <h2 className="text-lg font-bold">Innings summary: {state.summary.team} {state.summary.score}</h2>
          {state.summary.text && <p className="my-2">{state.summary.text} <span className="text-xs text-emerald-300">(written by AI)</span></p>}
          <ul className="list-disc pl-5">{state.summary.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
        </div>
      )}
      <ul className="flex flex-wrap justify-center gap-3 text-sm text-emerald-200">
        <li>🟡 Four</li><li>🟣 Six</li><li>🔴 W: wicket</li><li>🔵 Wd: wide, Nb: no ball, B: bye, Lb: leg bye</li>
      </ul>
      </div>
      <div className="min-w-0 space-y-4">
      <div className="panel">
        <h2 className="mb-2 text-lg font-bold">Scorecard</h2>
        <Scorecard card={state.scorecard} />
      </div>
      <div className="panel">
        <h2 className="mb-2 text-lg font-bold">Ball by ball</h2>
        <ul className="max-h-80 space-y-2 overflow-y-auto">
          {[...state.balls].reverse().map((b) => (
            <li key={b.seq} className="flex items-center gap-3">
              <Ball ball={b} />
              <p><span className="text-emerald-300">Over {b.over}.{b.ballInOver}</span> {b.text}</p>
            </li>
          ))}
        </ul>
      </div>
      </div>
    </section>
  );
}
