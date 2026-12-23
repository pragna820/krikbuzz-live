// One bar for each over: height shows runs, red dots show wickets.
export default function OverGraph({ overs = [] }) {
  if (!overs.length) return null;
  const max = Math.max(6, ...overs.map((o) => o.runs));

  return (
    <div className="panel">
      <h2 className="text-lg font-bold">Runs per over</h2>
      <p className="mb-2 text-sm text-emerald-200">Taller bar means more runs. Each red dot is a wicket.</p>
      <ul className="flex h-44 items-end gap-1">
        {overs.map((o) => (
          <li
            key={o.over}
            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            title={`Over ${o.over}: ${o.runs} runs, ${o.wickets} wickets`}
          >
            <span className="flex flex-col gap-0.5">
              {Array.from({ length: o.wickets }, (_, i) => <span key={i} className="h-2 w-2 rounded-full bg-red-500" />)}
            </span>
            <span className="text-xs">{o.runs}</span>
            <span className="w-full rounded-t bg-yellow-400" style={{ height: `${(o.runs / max) * 65}%` }} />
            <span className="text-xs text-emerald-300">{o.over}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
