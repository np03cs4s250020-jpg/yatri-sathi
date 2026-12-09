import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth.js';
import { roleHome } from '../../auth/roles.js';
import { Wordmark } from '../brand/index.js';
import Button from '../ui/Button.jsx';
import ButtonLink from '../ui/ButtonLink.jsx';

// Until the festival, experience and trek pages exist, these point at the homepage sections.
const MAIN_NAV = [
  { label: 'Festivals', to: '/#calendar' },
  { label: 'Experiences', to: '/#ways' },
  { label: 'Treks', to: '/#ways' },
  { label: 'Stories', to: '/#memories' },
];

/**
 * Top bar for public and traveller pages. `overlay` sits on the homepage photo:
 * the links get a frosted pill instead of a white bar.
 */
export default function SiteHeader({ overlay = false }) {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    // Leave the private page first, so its own redirect to sign-in doesn't race with this one.
    navigate('/');
    await logout();
  }

  return (
    <header
      className={
        overlay
          ? 'absolute inset-x-0 top-0 z-10'
          : 'relative z-10 bg-white shadow-[0_1px_0_var(--color-line)]'
      }
    >
      <div
        className={[
          'mx-auto flex w-full max-w-[1360px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 sm:px-10',
          overlay ? 'py-7' : 'min-h-20 py-3',
        ].join(' ')}
      >
        <Wordmark />
        <nav
          aria-label="Main"
          className={[
            'hidden gap-1 rounded-full lg:flex',
            overlay ? 'bg-white/55 p-[5px]' : '',
          ].join(' ')}
        >
          {MAIN_NAV.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className="flex min-h-11 items-center rounded-full px-[18px] font-medium text-midnight no-underline hover:bg-white/70"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Account" className="flex items-center gap-2">
          {loading ? null : user ? (
            <>
              <NavLink
                to={roleHome(user.role)}
                className="flex min-h-11 items-center gap-2 rounded-full bg-mist py-1 pr-4 pl-1 font-semibold text-midnight no-underline"
              >
                <span
                  aria-hidden="true"
                  className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-glacier text-sm text-white"
                >
                  {user.name?.[0]?.toUpperCase()}
                </span>
                {user.name}
              </NavLink>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                Log out
              </Button>
            </>
          ) : (
            <>
              <Link
                to="/register?role=host"
                className="hidden min-h-11 items-center px-4 font-medium text-midnight no-underline sm:flex"
              >
                Become a host
              </Link>
              <ButtonLink to="/login" variant="dark" size="sm">
                Sign in
              </ButtonLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
