import { BrowserRouter, Link, Route, Routes } from 'react-router';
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
    <header className="sticky top-0 z-10 border-b border-emerald-800 bg-emerald-950/90 backdrop-blur">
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

function Pages() {
  const { session } = useAuth();
  const { state, chat } = useLive();
  const seq = state?.seq;

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/live" element={<LiveMatch />} />
      <Route path="/predictions" element={<Page><Predictions seq={seq} /></Page>} />
      <Route path="/leaderboard" element={<Page><Leaderboard seq={seq} /></Page>} />
      <Route path="/chat" element={<Page><Chat messages={chat} /></Page>} />
      <Route
        path="/ask"
        element={
          <Page>
            {session ? <AskMatch /> : <p><Link to="/login" className="underline">Log in</Link> to ask about the match.</p>}
          </Page>
        }
      />
      <Route path="/admin" element={<Admin />} />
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
            <main className="p-4 pb-24 md:pb-6">
              <Pages />
            </main>
          </div>
        </BrowserRouter>
      </LiveProvider>
    </AuthProvider>
  );
}
