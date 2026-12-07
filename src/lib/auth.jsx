import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api } from './api';

const AuthCtx = createContext(null);
const MetaCtx = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState({ loading: true, user: null, professional: null, plan: null });
  const [meta, setMeta] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const me = await api.get('/auth/me');
      setSession({ loading: false, user: me.user, professional: me.professional || null, plan: me.plan || null, managedRegions: me.managedRegions || null });
    } catch {
      setSession({ loading: false, user: null, professional: null, plan: null });
    }
  }, []);

  useEffect(() => {
    refresh();
    api.get('/meta').then((m) => {
      setMeta(m);
      document.title = `${m.appName} — Profissionais de confiança perto de você`;
    }).catch(() => setMeta({ appName: 'Vitrine', region: { status: 'active', short_name: '' }, categories: [], neighborhoods: [], cities: [], regions: [], stats: {} }));
  }, [refresh]);

  const login = async (email, password) => {
    const me = await api.post('/auth/login', { email, password });
    setSession({ loading: false, ...me });
    return me;
  };
  const register = async (payload) => {
    const me = await api.post('/auth/register', payload);
    setSession({ loading: false, ...me });
    return me;
  };
  const logout = async () => {
    await api.post('/auth/logout');
    setSession({ loading: false, user: null, professional: null, plan: null });
  };

  return (
    <AuthCtx.Provider value={{ ...session, refresh, login, register, logout, setSession }}>
      <MetaCtx.Provider value={meta}>{children}</MetaCtx.Provider>
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
export const useMeta = () => useContext(MetaCtx);

export const homeFor = (user) =>
  !user ? '/' : user.role === 'professional' ? '/painel' : ['admin', 'master', 'regional'].includes(user.role) ? '/admin' : '/conta';

/** Protege rotas por papel. */
export function RequireRole({ roles, children }) {
  const { loading, user } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="page-loading"><div className="spinner" /></div>;
  if (!user) return <Navigate to={`/entrar?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />;
  return children;
}
