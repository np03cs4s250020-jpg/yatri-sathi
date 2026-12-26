import { m } from 'motion/react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth.js';
import { ROLE_LABELS } from '../../auth/roles.js';
import { Sathi } from '../brand/index.js';
import PageTransition from '../motion/PageTransition.jsx';
import { SPRING } from '../motion/tokens.js';
import Avatar from '../ui/Avatar.jsx';
import Icon from '../ui/Icon.jsx';

// Menus from the host & guide and admin designs. Only pages that exist are listed;
// the rest of the design's menu (listings, calendar, payouts…) is added with each feature.
const MENUS = {
  host: [
    { icon: 'home', label: 'Today', to: '/host', end: true },
    { icon: 'shield', label: 'Verification', to: '/host/verification' },
    { icon: 'user', label: 'Profile', to: '/host/profile' },
    { icon: 'lock', label: 'Sign-in and security', to: '/host/security' },
  ],
  admin: [
    { icon: 'grid', label: 'Overview', to: '/admin', end: true },
    { icon: 'shield', label: 'Verification', to: '/admin/verification' },
    { icon: 'users', label: 'Users', to: '/admin/users' },
    { icon: 'lock', label: 'Sign-in and security', to: '/admin/security' },
  ],
};

const linkBase =
  'flex min-h-11 items-center gap-3 rounded-[14px] px-3.5 font-semibold no-underline';

/** Dark side menu for host, guide and admin pages. */
export default function SideShell({ area }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const menu = MENUS[area];
  const sub = area === 'admin' ? 'Admin' : user?.role === 'guide' ? 'Guide' : 'Host';

  async function handleLogout() {
    navigate('/');
    await logout();
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-6 bg-midnight px-4 py-6 text-white lg:sticky lg:top-0 lg:h-screen">
        <NavLink to={menu[0].to} className="flex items-center gap-3 px-1.5 text-white no-underline">
          <Sathi size={40} />
          <span className="flex flex-col leading-[1.05]">
            <span className="font-display text-[19px] font-bold">Yatri Sathi</span>
            <span className="text-[13px] font-semibold text-marigold">{sub}</span>
          </span>
        </NavLink>
        <nav aria-label={sub} className="flex flex-wrap gap-1 lg:flex-col lg:flex-nowrap">
          {menu.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                [
                  linkBase,
                  'relative transition-colors duration-200',
                  isActive ? 'text-white' : 'text-line-strong hover:text-white',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <m.span
                      layoutId={`side-nav-${area}`}
                      transition={SPRING}
                      className="absolute inset-0 rounded-[14px] bg-midnight-2"
                    />
                  )}
                  <Icon name={item.icon} className="relative" />
                  <span className="relative">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-3 border-t border-midnight-2 px-2 pt-3">
          <Avatar user={user} size={36} tone="slate" />
          <span className="flex min-w-0 flex-1 flex-col text-sm leading-tight">
            <b className="truncate">{user?.name}</b>
            <span className="text-[13px] text-on-dark-muted">{ROLE_LABELS[user?.role]}</span>
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full text-on-dark-muted hover:bg-midnight-2 hover:text-white"
          >
            <Icon name="logout" size={18} />
            <span className="sr-only">Log out</span>
          </button>
        </div>
      </aside>
      <main className="min-w-0 bg-white px-5 pt-8 pb-16 sm:px-10">
        <PageTransition>
          <Outlet />
        </PageTransition>
      </main>
    </div>
  );
}
