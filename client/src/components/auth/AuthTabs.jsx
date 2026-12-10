import { m } from 'motion/react';
import { Link } from 'react-router-dom';
import { SPRING } from '../motion/tokens.js';

/** Sign in | Create account switch at the top of the auth form. */
export default function AuthTabs({ current, state }) {
  const tab = (to, label, on) => (
    <Link
      to={to}
      state={state}
      aria-current={on ? 'page' : undefined}
      className={[
        'relative flex min-h-11 items-center rounded-full px-[22px] font-semibold no-underline transition-colors duration-300',
        on ? 'text-white' : 'text-midnight hover:bg-white',
      ].join(' ')}
    >
      {on && (
        <m.span
          layoutId="auth-tab"
          transition={SPRING}
          className="absolute inset-0 rounded-full bg-midnight"
        />
      )}
      <span className="relative">{label}</span>
    </Link>
  );
  return (
    <nav
      aria-label="Sign in or create an account"
      className="flex gap-1 self-start rounded-full bg-mist p-1"
    >
      {tab('/login', 'Sign in', current === 'in')}
      {tab('/register', 'Create account', current === 'up')}
    </nav>
  );
}
