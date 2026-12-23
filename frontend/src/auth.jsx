import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// Reads the saved login, ignoring it if it is damaged or storage is blocked.
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem('session'));
    const { exp } = JSON.parse(atob(saved.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return exp * 1000 > Date.now() ? saved : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(load);

  // Pass { token, user } to log in, or null to log out.
  function save(next) {
    setSession(next);
    try {
      if (next) localStorage.setItem('session', JSON.stringify(next));
      else localStorage.removeItem('session');
    } catch {
      // Storage is blocked: the login simply lasts until the page is closed.
    }
  }

  return <AuthContext.Provider value={{ session, save }}>{children}</AuthContext.Provider>;
}
