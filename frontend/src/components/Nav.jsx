import { Bot, House, MessageCircle, Radio, Shield, Target, Trophy } from 'lucide-react';
import { NavLink } from 'react-router';
import { useAuth } from '../auth.jsx';

const LINKS = [
  ['/', 'Home', 'Home', House],
  ['/live', 'Live Match', 'Live', Radio],
  ['/predictions', 'Predictions', 'Predict', Target],
  ['/leaderboard', 'Leaderboard', 'Ranks', Trophy],
  ['/chat', 'Fan Chat', 'Chat', MessageCircle],
  ['/ask', 'Ask the Match', 'Ask', Bot],
];

// Buttons across the top on a computer, a bar along the bottom on a phone.
export default function Nav() {
  const { session } = useAuth();
  const links = session?.user.role === 'ADMIN' ? [...LINKS, ['/admin', 'Admin', 'Admin', Shield]] : LINKS;

  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-emerald-800 bg-emerald-950 md:static md:justify-center md:gap-2 md:border-0 md:bg-transparent md:pt-3">
      {links.map(([to, name, shortName, Icon]) => (
        <NavLink
          key={to}
          to={to}
          end
          aria-label={name}
          className={({ isActive }) =>
            `flex flex-1 flex-col items-center gap-1 py-2 text-xs md:flex-none md:flex-row md:gap-2 md:rounded-full md:px-4 md:text-base ${
              isActive ? 'font-bold text-amber-400 md:bg-amber-400 md:text-emerald-950' : 'text-emerald-200 md:bg-emerald-900'
            }`
          }
        >
          <Icon size={20} aria-hidden="true" />
          <span className="md:hidden">{shortName}</span>
          <span className="hidden md:inline">{name}</span>
        </NavLink>
      ))}
    </nav>
  );
}
