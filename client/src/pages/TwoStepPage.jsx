import { useEffect, useId, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { needsTwoStepSetup, roleHome, securityPath } from '../auth/roles.js';
import api from '../lib/api.js';
import { formError } from '../lib/errors.js';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import { Alert, Button, Checkbox, Icon, Input, OtpInput } from '../components/ui/index.js';

const COPY = {
  email: {
    icon: 'mail',
    title: 'Check your email',
    text: (c) => (
      <>
        We sent a 6-digit code to <b>{c.email}</b>. It works for {c.codeMinutes} minutes.
      </>
    ),
  },
  totp: {
    icon: 'phone',
    title: 'Open your authenticator app',
    text: () => 'Enter the 6-digit code shown for Yatri Sathi.',
  },
  backup: {
    icon: 'key',
    title: 'Use a backup code',
    text: () => 'Enter one of the 10 backup codes you saved when you turned on two-step sign-in.',
  },
};

/** Seconds left until `deadline` (a timestamp), ticking once a second. */
function useSecondsUntil(deadline) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const every = setInterval(tick, 1000);
    // One last tick when the deadline passes, then stop.
    const done = setTimeout(
      () => {
        clearInterval(every);
        tick();
      },
      Math.max(0, deadline - Date.now()) + 50,
    );
    return () => {
      clearInterval(every);
      clearTimeout(done);
    };
  }, [deadline]);
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * Step 2 of sign-up (confirm the email) and of sign-in (code from email, the authenticator app,
 * or a backup code). The session cookie is only set once a code is accepted.
 */
export default function TwoStepPage() {
  const { verifyTwoStep } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const [challenge, setChallenge] = useState(location.state?.twoStep ?? null);
  const [method, setMethod] = useState(location.state?.twoStep?.method ?? 'email');
  const [code, setCode] = useState('');
  const [trust, setTrust] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [expired, setExpired] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resendAt, setResendAt] = useState(
    () => Date.now() + (location.state?.twoStep?.resendInSeconds ?? 0) * 1000,
  );
  const resendIn = useSecondsUntil(resendAt);
  const waitFor = (seconds) => setResendAt(Date.now() + seconds * 1000);
  const errorId = useId();

  // After a reload the challenge comes from the server (it lives in an HTTP-only cookie).
  useEffect(() => {
    if (challenge) return undefined;
    let active = true;
    api
      .get('/auth/two-step/challenge')
      .then((res) => {
        if (!active) return;
        setChallenge(res.data.twoStep);
        setMethod(res.data.twoStep.method);
        waitFor(res.data.twoStep.resendInSeconds);
      })
      .catch(() => active && navigate('/login', { replace: true }));
    return () => {
      active = false;
    };
  }, [challenge, navigate]);

  if (!challenge) {
    return (
      <AuthLayout>
        <p role="status" className="text-slate">
          Loading…
        </p>
      </AuthLayout>
    );
  }

  const signup = challenge.purpose === 'signup';
  const copy = COPY[method];

  function switchTo(next) {
    setMethod(next);
    setCode('');
    setError('');
    setNotice('');
  }

  async function sendNewCode() {
    setError('');
    setNotice('');
    try {
      const res = await api.post('/auth/two-step/resend');
      setChallenge(res.data.twoStep);
      waitFor(res.data.twoStep.resendInSeconds);
      setMethod('email');
      setCode('');
      setExpired(false);
      setNotice(`We sent a new code to ${res.data.twoStep.email}.`);
    } catch (err) {
      const data = err?.response?.data;
      if (data?.resendInSeconds) waitFor(data.resendInSeconds);
      setError(formError(err).message);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    const value = code.trim();
    if (method !== 'backup' && !/^\d{6}$/.test(value)) {
      setError('Enter all 6 digits.');
      return;
    }
    if (method === 'backup' && !value) {
      setError('Enter a backup code.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await verifyTwoStep({ code: value, method, trustDevice: trust });
      if (needsTwoStepSetup(user)) {
        navigate(securityPath(user.role), { replace: true, state: { setupRequired: true } });
      } else {
        navigate(from && from !== '/login' ? from : roleHome(user.role), { replace: true });
      }
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      setExpired(status === 410);
      setError(formError(err).message);
      setCode('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      {signup ? (
        <div className="flex flex-col gap-2">
          <div aria-hidden="true" className="flex gap-2">
            <span className="h-1.5 flex-1 rounded-full bg-midnight" />
            <span className="h-1.5 flex-1 rounded-full bg-midnight" />
          </div>
          <span className="text-[13px] font-semibold text-slate">Step 2 of 2</span>
        </div>
      ) : (
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-glacier-tint text-glacier-text">
          <Icon name={copy.icon} size={25} />
        </span>
      )}

      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">
          {signup ? `Confirm it’s you, ${challenge.name.split(' ')[0]}` : copy.title}
        </h1>
        <p className="m-0 text-ink-2">
          {signup ? (
            <>
              Enter the code we sent to <b>{challenge.email}</b> to finish creating your account.
            </>
          ) : (
            copy.text(challenge)
          )}
        </p>
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        {method === 'backup' ? (
          <Input
            label="Backup code"
            name="backupCode"
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="XXXX-XXXX"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            error={error}
          />
        ) : (
          <>
            <OtpInput
              value={code}
              onChange={setCode}
              invalid={Boolean(error)}
              describedBy={error ? errorId : undefined}
              disabled={submitting}
              autoFocus
            />
            {error && (
              <p
                id={errorId}
                role="alert"
                className="m-0 flex items-center gap-2 text-[15px] font-semibold text-error"
              >
                <Icon name="alert" size={18} />
                {error}
              </p>
            )}
          </>
        )}

        {challenge.canTrustDevice && (
          <Checkbox
            label="Trust this device for 30 days"
            checked={trust}
            onChange={(e) => setTrust(e.target.checked)}
          />
        )}

        <Button type="submit" size="lg" block disabled={submitting}>
          {submitting ? 'Checking…' : signup ? 'Confirm email' : 'Verify and sign in'}
        </Button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3 text-[15px]">
        {method === 'email' &&
          (resendIn > 0 && !expired ? (
            <span className="text-slate" aria-live="off">
              Resend code in {fmt(resendIn)}
            </span>
          ) : (
            <button
              type="button"
              onClick={sendNewCode}
              className="link min-h-11 cursor-pointer border-0 bg-transparent p-0"
            >
              Send a new code
            </button>
          ))}
        {method !== 'email' && (
          <button
            type="button"
            onClick={sendNewCode}
            className="link min-h-11 cursor-pointer border-0 bg-transparent p-0"
          >
            Email me a code instead
          </button>
        )}
        {challenge.canUseApp && method !== 'totp' && (
          <button
            type="button"
            onClick={() => switchTo('totp')}
            className="link min-h-11 cursor-pointer border-0 bg-transparent p-0"
          >
            Use an authenticator app
          </button>
        )}
      </div>

      {challenge.canUseBackupCode && method !== 'backup' && (
        <p className="m-0 text-[13px] text-slate">
          Lost access to your email or phone?{' '}
          <button
            type="button"
            onClick={() => switchTo('backup')}
            className="link min-h-11 cursor-pointer border-0 bg-transparent p-0 text-[13px]"
          >
            Use a backup code
          </button>
        </p>
      )}
    </AuthLayout>
  );
}
