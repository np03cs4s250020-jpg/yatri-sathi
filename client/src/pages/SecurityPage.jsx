import { useAuth } from '../auth/useAuth.js';
import { needsTwoStepSetup, roleHome } from '../auth/roles.js';
import { Bubble } from '../components/brand/index.js';
import TwoStepSettings from '../components/security/TwoStepSettings.jsx';
import { Alert, ButtonLink } from '../components/ui/index.js';

/**
 * Settings › Sign-in and security. Hosts, guides and admins land here until two-step is on.
 * Travellers see it inside SettingsLayout; hosts, guides and admins inside the side menu (`inShell`).
 */
export default function SecurityPage({ inShell = false }) {
  const { user } = useAuth();
  const mustSetUp = needsTwoStepSetup(user);

  return (
    <div className="flex flex-col gap-8">
      {inShell ? (
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold tracking-[0.1em] text-slate uppercase">
            Settings
          </span>
          <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">
            Sign-in and security
          </h1>
        </div>
      ) : (
        // Travellers: the settings menu already carries the page's h1.
        <h2 className="m-0 font-display text-[26px] leading-tight font-semibold">
          Sign-in and security
        </h2>
      )}
      {mustSetUp ? (
        <Alert tone="warning">
          Before you open your dashboard, turn on two-step sign-in. It keeps payouts and guests’
          addresses safe.
        </Alert>
      ) : (
        !inShell && (
          <Bubble expression="hello">
            A code as well as your password means nobody else can get in.
          </Bubble>
        )
      )}
      <TwoStepSettings />
      {!mustSetUp && inShell && (
        <ButtonLink to={roleHome(user.role)} variant="outline" className="self-start">
          Back to dashboard
        </ButtonLink>
      )}
    </div>
  );
}
