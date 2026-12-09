import { Link } from 'react-router-dom';

/** Sign in | Create account switch at the top of the auth form. */
export default function AuthTabs({ current, state }) {
  const tab = (to, label, on) => (
    <Link
      to={to}
      state={state}
      aria-current={on ? 'page' : undefined}
      className={[
        'flex min-h-11 items-center rounded-full px-[22px] font-semibold no-underline',
        on ? 'bg-midnight text-white' : 'text-midnight hover:bg-white',
      ].join(' ')}
    >
      {label}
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
