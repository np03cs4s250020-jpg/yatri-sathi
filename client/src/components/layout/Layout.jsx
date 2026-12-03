import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth.js';
import { roleHome } from '../../auth/roles.js';
import Button from '../ui/Button.jsx';

export default function Layout() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    // Leave the private page first, so its own redirect to login doesn't race with this one.
    navigate('/');
    await logout();
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="font-display text-xl font-semibold text-ink">
            Yatri Sathi
          </Link>
          <nav aria-label="Account" className="flex items-center gap-2">
            {loading ? null : user ? (
              <>
                <Link
                  to={roleHome(user.role)}
                  className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-ink hover:bg-ink/5"
                >
                  {user.name}
                </Link>
                <Button variant="ghost" onClick={handleLogout}>
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-ink hover:bg-ink/5"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-11 items-center rounded-lg bg-crimson px-4 font-semibold text-white hover:bg-crimson-dark"
                >
                  Sign up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
