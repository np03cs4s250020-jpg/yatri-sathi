import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth.js';

/**
 * Wraps private routes. While the session is being checked it shows a loading message;
 * signed-out visitors are sent to /login and brought back afterwards.
 */
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <p role="status" className="mx-auto max-w-3xl px-4 py-10 text-muted">
        Loading…
      </p>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  }

  return children ?? <Outlet />;
}
