import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { roleHome } from './roles.js';
import { useAuth } from './useAuth.js';

/**
 * Wraps private routes. While the session is being checked it shows a loading message;
 * signed-out visitors are sent to /login and brought back afterwards.
 * Pass `roles` to allow only some roles; others see a "no access" message.
 * (The API checks roles too: this only keeps people out of pages they can't use.)
 */
export default function ProtectedRoute({ roles, children }) {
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

  if (roles && !roles.includes(user.role)) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-semibold">You don&apos;t have access to this page</h1>
        <p className="mt-2 text-muted">This page is for a different type of account.</p>
        <Link
          to={roleHome(user.role)}
          className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-crimson px-5 font-semibold text-white hover:bg-crimson-dark"
        >
          Go to my home page
        </Link>
      </main>
    );
  }

  return children ?? <Outlet />;
}
