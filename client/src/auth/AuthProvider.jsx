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

  // Sign-up always continues with an emailed code: returns { twoStep } and signs nobody in yet.
  const register = useCallback(
    async (details) => (await api.post('/auth/register', details)).data,
    [],
  );

  // Returns { user } when the password is enough, or { twoStep } when a code is needed.
  const login = useCallback(
    async (email, password) => {
      const data = (await api.post('/auth/login', { email, password })).data;
      if (data.user) signedIn(data.user);
      return data;
    },
    [signedIn],
  );

  // The second step: { code, method: email | totp | backup, trustDevice }.
  const verifyTwoStep = useCallback(
    async (body) => signedIn((await api.post('/auth/two-step/verify', body)).data.user),
    [signedIn],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // The cookie expires on its own; still sign out on this device below.
    } finally {
      // Sign out locally even if the request fails, so a shared device is never left signed in.
      signedIn(null);
    }
  }, [signedIn]);

  const value = useMemo(
    () => ({ user, loading, register, login, verifyTwoStep, logout, setUser: signedIn }),
    [user, loading, register, login, verifyTwoStep, logout, signedIn],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
