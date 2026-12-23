import { useEffect, useRef, useState } from 'react';
import { useLive } from '../live.jsx';

const message = (b) => {
  if (b.isWicket) return `Wicket! ${b.batter} is out`;
  if (b.batterRuns === 6) return `Six! ${b.batter}`;
  if (b.batterRuns === 4) return `Four! ${b.batter}`;
  return null;
};

// A popup for each new wicket, four or six, on every page.
export default function Alerts() {
  const { state } = useLive();
  const seen = useRef(null);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    if (!state?.balls) return;
    // The first load is history, so it shows no popup.
    const fresh = seen.current === null ? [] : state.balls.filter((b) => b.seq > seen.current && message(b));
    seen.current = state.seq;
    if (fresh.length) setAlert(fresh.at(-1));
  }, [state]);

  useEffect(() => {
    if (!alert) return;
    const timer = setTimeout(() => setAlert(null), 3500);
    return () => clearTimeout(timer);
  }, [alert]);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-30 md:bottom-6 flex justify-center px-4">
      {alert && (
        <p className={`rounded-full px-6 py-3 text-lg font-bold shadow-lg ${alert.isWicket ? 'bg-red-600' : 'bg-amber-400 text-emerald-950'}`}>
          {message(alert)}
        </p>
      )}
    </div>
  );
}
