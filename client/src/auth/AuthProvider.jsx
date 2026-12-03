import { useCallback, useMemo, useState } from 'react';
import api from '../lib/api.js';
import { AuthContext } from './AuthContext.js';

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  const register = useCallback(async (details) => {
    const res = await api.post('/auth/register', details);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const value = useMemo(() => ({ user, register, login }), [user, register, login]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
