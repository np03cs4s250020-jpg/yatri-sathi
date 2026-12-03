import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api from '../lib/api.js';
import { AuthContext } from './AuthContext.js';

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Bumped on every login/register/logout so a slow session check can't overwrite them.
  const version = useRef(0);

  useEffect(() => {
    const started = version.current;
    (async () => {
      try {
        const res = await api.get('/auth/me');
        if (version.current === started) setUser(res.data.user);
      } catch {
        if (version.current === started) setUser(null);
      } finally {
        if (version.current === started) setLoading(false);
      }
    })();
  }, []);

  const signedIn = useCallback((nextUser) => {
    version.current += 1;
    setUser(nextUser);
    setLoading(false);
    return nextUser;
  }, []);

  const register = useCallback(
    async (details) => signedIn((await api.post('/auth/register', details)).data.user),
    [signedIn],
  );

  const login = useCallback(
    async (email, password) =>
      signedIn((await api.post('/auth/login', { email, password })).data.user),
    [signedIn],
  );

  const value = useMemo(
    () => ({ user, loading, register, login }),
    [user, loading, register, login],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
