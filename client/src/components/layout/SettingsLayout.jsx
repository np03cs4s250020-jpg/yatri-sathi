import { m } from 'motion/react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth.js';
import PageTransition from '../motion/PageTransition.jsx';
import { SPRING } from '../motion/tokens.js';
import Icon from '../ui/Icon.jsx';

// The design's settings menu. Only pages that exist are listed; the rest come with their features.
const ITEMS = [
  { icon: 'user', label: 'Profile', to: '/account/profile' },
  { icon: 'lock', label: 'Sign-in and security', to: '/account/security' },
];

const itemBase = 'flex min-h-12 items-center gap-3 rounded-[14px] px-4 font-semibold no-underline';

/** Traveller settings: menu on the left, the chosen page on the right. */
export default function SettingsLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    navigate('/');
    await logout();
  }

  return (
    <main className="mx-auto grid max-w-[1360px] gap-10 px-5 pt-10 pb-16 sm:px-10 lg:grid-cols-[280px_minmax(0,720px)] lg:gap-16">
      <nav aria-labelledby="settings-h" className="flex flex-col gap-1">
        <h1
          id="settings-h"
          className="m-0 px-4 pb-4 font-display text-[26px] leading-tight font-semibold"
        >
          Settings
        </h1>
        <div className="flex flex-wrap gap-1 lg:flex-col">
          {ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                [itemBase, 'relative text-midnight', isActive ? '' : 'hover:bg-mist'].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <m.span
                      layoutId="settings-nav"
                      transition={SPRING}
                      className="absolute inset-0 rounded-[14px] bg-mist"
                    />
                  )}
                  <Icon name={item.icon} className="relative" />
                  <span className="relative">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={handleLogout}
            className={[
              itemBase,
              'cursor-pointer border-0 bg-transparent text-error hover:bg-error-tint lg:mt-4',
            ].join(' ')}
          >
            <Icon name="logout" />
            Log out
          </button>
        </div>
      </nav>
      <PageTransition className="min-w-0">
        <Outlet />
      </PageTransition>
    </main>
  );
}
