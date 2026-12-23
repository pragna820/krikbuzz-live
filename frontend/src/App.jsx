import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router';
import { AuthProvider, useAuth } from './auth.jsx';
import Alerts from './components/Alerts.jsx';
import AskMatch from './components/AskMatch.jsx';
import Chat from './components/Chat.jsx';
import Leaderboard from './components/Leaderboard.jsx';
import Nav from './components/Nav.jsx';
import Predictions from './components/Predictions.jsx';
import { LiveProvider, useLive } from './live.jsx';
import Admin from './pages/Admin.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Home from './pages/Home.jsx';
import LiveMatch from './pages/LiveMatch.jsx';

function Header() {
  const { session, save } = useAuth();
  return (
    <header className="sticky top-0 z-30 h-20 border-b border-emerald-800 bg-emerald-950/90 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <Link to="/" className="font-score text-3xl">🏏 Krikbuzz Live</Link>
        {session ? (
          <button onClick={() => save(null)} className="underline">Log out</button>
        ) : (
          <span className="flex gap-4">
            <Link to="/login">Log in</Link>
            <Link to="/signup">Sign up</Link>
          </span>
        )}
      </div>
    </header>
  );
}

const Page = ({ children }) => <section className="panel mx-auto max-w-xl space-y-4">{children}</section>;

// Only Home is open. Every other page needs a login.
function Private({ children }) {
  return useAuth().session ? children : <Navigate to="/login" replace />;
}

function Pages() {
  const { state, chat } = useLive();
  const seq = state?.seq;

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/live" element={<Private><LiveMatch /></Private>} />
      <Route path="/predictions" element={<Private><Page><Predictions seq={seq} /></Page></Private>} />
      <Route path="/leaderboard" element={<Private><Page><Leaderboard seq={seq} /></Page></Private>} />
      <Route path="/chat" element={<Private><Page><Chat messages={chat} /></Page></Private>} />
      <Route path="/ask" element={<Private><Page><AskMatch /></Page></Private>} />
      <Route path="/admin" element={<Private><Admin /></Private>} />
      {/* The key gives each screen a fresh form. */}
      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/signup" element={<AuthPage key="signup" mode="signup" />} />
      <Route path="*" element={<p className="text-center">Page not found. <Link to="/" className="underline">Go home</Link></p>} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <LiveProvider>
        <BrowserRouter>
          <div className="stadium min-h-screen text-white">
            <Header />
            <Nav />
            <Alerts />
            <main className="p-4 pb-24 md:ml-60 md:p-6">
              <Pages />
            </main>
          </div>
        </BrowserRouter>
      </LiveProvider>
    </AuthProvider>
  );
}
