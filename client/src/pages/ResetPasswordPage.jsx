import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { roleHome } from '../auth/roles.js';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import { Alert, Button, ButtonLink, Icon, Input } from '../components/ui/index.js';
import api from '../lib/api.js';
import { formError } from '../lib/errors.js';
import { PASSWORD_RULES, passwordStrength, STRENGTH_LABELS } from '../lib/password.js';

/** The token is after "#" in the emailed link, so it never reaches a server log. */
function readToken() {
  const match = window.location.hash.match(/token=([A-Za-z0-9_-]+)/);
  return match?.[1] ?? null;
}

const BAR = ['', 'bg-error', 'bg-warning', 'bg-success', 'bg-success'];

/** Choose a new password from the emailed link (US-018). */
export default function ResetPasswordPage() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [token] = useState(readToken);
  const [status, setStatus] = useState(token ? 'checking' : 'invalid'); // checking | ready | invalid
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!token) return undefined;
    // Take the token out of the address bar and history once it has been read.
    window.history.replaceState(window.history.state, '', window.location.pathname);
    let active = true;
    api
      .post('/auth/reset-password/check', { token })
      .then(({ data }) => {
        if (!active) return;
        setEmail(data.email);
        setStatus('ready');
      })
      .catch(() => active && setStatus('invalid'));
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage('');
    const fields = {};
    const broken = PASSWORD_RULES.find((r) => !r.test(password));
    if (broken) fields.password = `Your password needs: ${broken.label.toLowerCase()}`;
    if (!again) fields.again = 'Please type your password again';
    else if (again !== password) fields.again = 'Passwords do not match';
    setErrors(fields);
    if (Object.keys(fields).length) return;

    setSaving(true);
    try {
      const { data } = await api.post('/auth/reset-password', { token, password });
      if (data.twoStep) {
        navigate('/verify', { replace: true, state: { twoStep: data.twoStep } });
        return;
      }
      setUser(data.user);
      navigate(roleHome(data.user.role), { replace: true });
    } catch (err) {
      if (err?.response?.data?.code === 'RESET_INVALID') {
        setStatus('invalid');
        return;
      }
      const { message: msg, fields: serverFields } = formError(err);
      setErrors(serverFields);
      setMessage(Object.keys(serverFields).length ? '' : msg);
    } finally {
      setSaving(false);
    }
  }

  if (status === 'checking') {
    return (
      <AuthLayout>
        <p role="status" className="m-0 text-slate">
          Checking your link…
        </p>
      </AuthLayout>
    );
  }

  if (status === 'invalid') {
    return (
      <AuthLayout>
        <span
          aria-hidden="true"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-warning-tint text-warning"
        >
          <Icon name="alert" />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">
            This link doesn’t work any more
          </h1>
          <p className="m-0 text-ink-2">
            Reset links work for 30 minutes and only once. Ask for a new one and we’ll email it to
            you.
          </p>
        </div>
        <ButtonLink to="/forgot-password" size="lg" block>
          Send a new link
        </ButtonLink>
        <Link
          to="/login"
          className="flex min-h-11 items-center gap-2 self-start text-[15px] font-semibold text-midnight no-underline"
        >
          <Icon name="back" size={18} />
          Back to sign in
        </Link>
      </AuthLayout>
    );
  }

  const strength = passwordStrength(password);

  return (
    <AuthLayout>
      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">
          Choose a new password
        </h1>
        <p className="m-0 text-ink-2">For {email}</p>
      </div>
      {message && <Alert>{message}</Alert>}
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        {/* Lets password managers save the new password against the right account. */}
        <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />
        <div className="flex flex-col gap-3">
          <Input
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            maxLength={128}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrors((f) => ({ ...f, password: undefined }));
            }}
            error={errors.password}
          />
          <div className="flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <span
                key={n}
                className={[
                  'h-1.5 flex-1 rounded-full',
                  n <= strength ? BAR[strength] : 'bg-line',
                ].join(' ')}
              />
            ))}
          </div>
          {password && (
            <span className="sr-only" aria-live="polite">
              Password strength: {STRENGTH_LABELS[strength]}
            </span>
          )}
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {PASSWORD_RULES.map((rule) => {
              const ok = rule.test(password);
              return (
                <li
                  key={rule.label}
                  className={[
                    'flex items-center gap-2 text-sm',
                    ok ? 'text-success' : 'text-slate',
                  ].join(' ')}
                >
                  <Icon name={ok ? 'check' : 'x'} size={16} />
                  {rule.label}
                  <span className="sr-only">{ok ? ' (done)' : ' (not yet)'}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <Input
          label="Type it again"
          name="again"
          type="password"
          autoComplete="new-password"
          required
          value={again}
          onChange={(e) => {
            setAgain(e.target.value);
            setErrors((f) => ({ ...f, again: undefined }));
          }}
          error={errors.again}
        />
        <Button type="submit" size="lg" block disabled={saving}>
          {saving ? 'Saving…' : 'Save and sign in'}
        </Button>
        <p className="m-0 text-[13px] text-slate">
          For your safety, we’ll sign you out on other devices.
        </p>
      </form>
    </AuthLayout>
  );
}
