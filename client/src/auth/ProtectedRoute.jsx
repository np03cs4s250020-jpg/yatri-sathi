import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Sathi } from '../components/brand/index.js';
import ButtonLink from '../components/ui/ButtonLink.jsx';
import { needsTwoStepSetup, roleHome, securityPath } from './roles.js';
import { useAuth } from './useAuth.js';

/**
 * Wraps private routes. While the session is being checked it shows a loading message;
 * signed-out visitors are sent to /login and brought back afterwards.
 * Pass `roles` to allow only some roles; others see a "no access" message.
 * Hosts, guides and admins without two-step sign-in are sent to set it up first.
 * (The API checks roles and two-step too: this only keeps people out of pages they can't use.)
 */
export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <p role="status" className="mx-auto max-w-3xl px-5 py-10 text-slate">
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
      <main className="mx-auto flex max-w-3xl flex-col items-start gap-4 px-5 py-16">
        <Sathi size={64} expression="concerned" />
        <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-tight font-semibold">
          You don&apos;t have access to this page
        </h1>
        <p className="m-0 text-slate">This page is for a different type of account.</p>
        <ButtonLink to={roleHome(user.role)} variant="dark">
          Go to my home page
        </ButtonLink>
      </main>
    );
  }

  const setupPath = securityPath(user.role);
  if (needsTwoStepSetup(user) && location.pathname !== setupPath) {
    return <Navigate to={setupPath} replace state={{ setupRequired: true }} />;
  }

  return children ?? <Outlet />;
}
