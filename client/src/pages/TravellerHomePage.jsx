import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { Bubble } from '../components/brand/index.js';
import { ButtonLink, Icon } from '../components/ui/index.js';

export default function TravellerHomePage() {
  const { user } = useAuth();
  return (
    <main className="mx-auto flex max-w-[1360px] flex-col gap-10 px-5 py-12 sm:px-10">
      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold tracking-[0.1em] text-slate uppercase">
          My trips
        </span>
        <h1 className="m-0 text-[clamp(40px,5vw,72px)] leading-[0.95] font-bold tracking-[-0.045em]">
          Namaste, {user?.name}
        </h1>
      </div>
      <section aria-labelledby="trips-h" className="flex flex-col gap-6 rounded-card bg-mist p-8">
        <h2 id="trips-h" className="m-0 text-[26px] leading-tight font-semibold">
          Your trips
        </h2>
        <Bubble tone="white">
          You have no bookings yet. Tell me your dates and I’ll show you what Nepal is celebrating.
        </Bubble>
        <ButtonLink to="/#calendar" variant="dark" className="self-start">
          See what’s on
        </ButtonLink>
      </section>
      <Link
        to="/account/profile"
        className="flex min-h-11 items-center gap-3 self-start rounded-full font-semibold text-midnight no-underline"
      >
        <Icon name="user" />
        <span className="link">Profile and settings</span>
        {user?.bio ? null : <span className="text-[13px] text-slate">Add a line for hosts</span>}
      </Link>
      <Link
        to="/account/security"
        className="flex min-h-11 items-center gap-3 self-start rounded-full font-semibold text-midnight no-underline"
      >
        <Icon name="lock" />
        <span className="link">Sign-in and security</span>
        {user?.twoStep?.enabled ? null : (
          <span className="text-[13px] text-slate">Two-step sign-in is off</span>
        )}
      </Link>
    </main>
  );
}
