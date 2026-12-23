import { createContext, useContext } from 'react';
import useLiveMatch from './hooks/useLiveMatch.js';

// One live connection, shared by every page.
const LiveContext = createContext(null);
export const useLive = () => useContext(LiveContext);

export function LiveProvider({ children }) {
  return <LiveContext.Provider value={useLiveMatch('demo')}>{children}</LiveContext.Provider>;
}
