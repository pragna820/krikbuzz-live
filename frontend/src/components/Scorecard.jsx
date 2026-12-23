function Table({ title, heads, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="text-emerald-300">
          <tr>
            <th className="py-1 text-left">{title}</th>
            {heads.map((h) => <th key={h} className="px-2 text-right">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, ...cells]) => (
            <tr key={name} className="border-t border-emerald-800">
              <td className="py-1">{name}</td>
              {cells.map((c, i) => <td key={i} className="px-2 text-right">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Scorecard({ card }) {
  if (!card?.batting.length) return null;
  return (
    <div className="space-y-4 text-sm sm:text-base">
      <p className="text-emerald-300">* on strike</p>
      <Table
        title="Batter"
        heads={['Runs', 'Balls', '4s', '6s', 'Strike rate']}
        rows={card.batting.map((p) => [p.out ? `${p.name} (out)` : p.onStrike ? `${p.name} *` : p.name, p.runs, p.balls, p.fours, p.sixes, p.strikeRate])}
      />
      <Table
        title="Bowler"
        heads={['Overs', 'Maidens', 'Runs', 'Wickets', 'Economy']}
        rows={card.bowling.map((p) => [p.name, p.overs, p.maidens, p.runs, p.wickets, p.economy])}
      />
    </div>
  );
}
