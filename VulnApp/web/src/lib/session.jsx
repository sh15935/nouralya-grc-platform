import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const Session = createContext(null);
export const useSession = () => useContext(Session);

export function SessionProvider({ children }) {
  const [user, setUser] = useState(undefined);
  useEffect(() => { api('/auth/me').then(setUser, () => setUser(null)); }, []);
  const login = async (email, password) => {
    const u = await api('/auth/login', { method: 'POST', body: { email, password } });
    setUser(u);
    return u;
  };
  const logout = async () => { await api('/auth/logout', { method: 'POST' }); setUser(null); };
  return <Session value={{ user, login, logout }}>{children}</Session>;
}
