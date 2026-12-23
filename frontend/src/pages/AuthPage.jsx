import { API } from '../config.js';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../auth.jsx';

export default function AuthPage({ mode }) {
  const signup = mode === 'signup';
  const { save } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${API}/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(event.target))),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      save(data);
      navigate('/');
    } catch (err) {
      // A SyntaxError or TypeError means the server did not answer properly.
      const offline = err instanceof SyntaxError || err instanceof TypeError;
      setError(offline ? 'Cannot reach the server. Please try again.' : err.message);
      setBusy(false);
    }
  }

  const field = (label, props) => (
    <label className="block">
      {label}
      <input required {...props} className="mt-1 w-full rounded-lg bg-white p-3 text-gray-900" />
    </label>
  );

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-bold">{signup ? 'Create your account' : 'Log in'}</h1>
      {signup && field('Name', { name: 'name', maxLength: 40, autoComplete: 'name' })}
      {field('Email', { name: 'email', type: 'email', autoComplete: 'email' })}
      {field('Password', {
        name: 'password',
        type: 'password',
        minLength: signup ? 8 : undefined,
        autoComplete: signup ? 'new-password' : 'current-password',
      })}
      {error && <p role="alert" className="rounded-lg bg-red-900 p-3">{error}</p>}
      <button disabled={busy} className="w-full rounded-lg bg-amber-400 p-3 font-bold text-emerald-950 disabled:opacity-60">
        {busy ? 'Please wait…' : signup ? 'Sign up' : 'Log in'}
      </button>
      <Link className="block text-center underline" to={signup ? '/login' : '/signup'}>
        {signup ? 'I already have an account' : 'Create a new account'}
      </Link>
    </form>
  );
}
