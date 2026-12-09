import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/useAuth.js';
import api from '../../lib/api.js';
import { formError } from '../../lib/errors.js';
import MethodChoice from '../auth/MethodChoice.jsx';
import { Alert, Button, Input, OtpInput, Tag } from '../ui/index.js';

const METHOD_LABEL = { email: 'Email code', totp: 'Authenticator app' };

function downloadCodes(codes) {
  const text = [
    'Yatri Sathi backup codes',
    'Each code works once. Keep them somewhere safe.',
    '',
    ...codes,
    '',
  ].join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'yatri-sathi-backup-codes.txt';
  a.click();
  URL.revokeObjectURL(url);
}

function BackupCodes({ codes, onDone }) {
  return (
    <div className="flex flex-col gap-4">
      <Alert tone="success">Two-step sign-in is on.</Alert>
      <div className="flex flex-col gap-1">
        <b className="font-display text-xl font-semibold">Save your backup codes</b>
        <span className="text-[15px] text-slate">
          If you lose your phone or can’t get to your email, each code signs you in once. We won’t
          show them again.
        </span>
      </div>
      <ol className="m-0 grid list-none grid-cols-2 gap-2 rounded-panel bg-mist p-4 font-mono text-[15px] font-semibold tracking-[0.06em]">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => downloadCodes(codes)}>
          Download
        </Button>
        <Button variant="dark" size="sm" onClick={onDone}>
          I’ve saved them
        </Button>
      </div>
    </div>
  );
}

/** Turning two-step on (or switching method): choose, then confirm with a first code. */
function Setup({ onEnabled, onCancel }) {
  const { setUser } = useAuth();
  const [method, setMethod] = useState('email');
  const [setup, setSetup] = useState(null); // server answer for the chosen method
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function start() {
    setError('');
    setBusy(true);
    try {
      setSetup((await api.post('/auth/two-step/setup', { method })).data);
      setCode('');
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError('');
    try {
      setSetup((await api.post('/auth/two-step/setup/resend')).data);
    } catch (err) {
      setError(formError(err).message);
    }
  }

  async function confirm(e) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Enter all 6 digits.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await api.post('/auth/two-step/setup/confirm', { method, code: code.trim() });
      setUser(res.data.user);
      onEnabled(res.data.backupCodes);
    } catch (err) {
      setError(formError(err).message);
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  if (!setup) {
    return (
      <div className="flex flex-col gap-4">
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 p-0 font-semibold">How should we ask you?</legend>
          <MethodChoice
            name="method"
            value="email"
            checked={method === 'email'}
            onChange={() => setMethod('email')}
            title="Email code"
            hint="We email you a code each time you sign in"
          />
          <MethodChoice
            name="method"
            value="totp"
            checked={method === 'totp'}
            onChange={() => setMethod('totp')}
            title="Authenticator app"
            hint="Google Authenticator, Microsoft Authenticator or similar"
          />
        </fieldset>
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button variant="dark" onClick={start} disabled={busy}>
            {busy ? 'Starting…' : 'Continue'}
          </Button>
          {onCancel && (
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={confirm} noValidate className="flex flex-col gap-4">
      {setup.method === 'totp' ? (
        <div className="flex flex-wrap items-start gap-4 rounded-[18px] bg-mist p-4">
          <img
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(setup.qrSvg)}`}
            alt="QR code for your authenticator app"
            width="148"
            height="148"
            className="flex-none rounded-xl bg-white p-1"
          />
          <span className="flex min-w-[180px] flex-1 flex-col gap-2 text-[15px] leading-snug">
            <b>Scan with your app</b>
            <span className="text-slate">Or type this key:</span>
            <code className="font-mono text-[13px] leading-relaxed font-semibold tracking-[0.06em] break-words">
              {setup.secret}
            </code>
          </span>
        </div>
      ) : (
        <p className="m-0 text-ink-2">
          We sent a 6-digit code to <b>{setup.email}</b>.
        </p>
      )}
      <div className="flex flex-col gap-2">
        <span aria-hidden="true" className="font-semibold">
          {setup.method === 'totp' ? 'Code from the app' : 'Code from the email'}
        </span>
        <OtpInput
          value={code}
          onChange={setCode}
          label={setup.method === 'totp' ? 'Code from the app' : 'Code from the email'}
          invalid={Boolean(error)}
        />
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="dark" disabled={busy}>
          {busy ? 'Checking…' : 'Turn on'}
        </Button>
        {setup.method === 'email' && (
          <button
            type="button"
            onClick={resend}
            className="link min-h-11 cursor-pointer border-0 bg-transparent p-0"
          >
            Send a new code
          </button>
        )}
        <Button variant="ghost" onClick={() => setSetup(null)}>
          Back
        </Button>
      </div>
    </form>
  );
}

/** Asks for the password before a sensitive change (new backup codes, turning off). */
function PasswordConfirm({ action, label, tone = 'dark', onDone, onCancel }) {
  const { setUser } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post(action, { password });
      if (res.data.user) setUser(res.data.user);
      onDone(res.data);
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 rounded-panel bg-mist p-4">
      <Input
        label="Your password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={error}
      />
      <div className="flex gap-2">
        <Button type="submit" variant={tone} size="sm" disabled={busy || !password}>
          {label}
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** The "Two-step sign-in" card from the settings design. */
export default function TwoStepSettings() {
  const [status, setStatus] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [mode, setMode] = useState('view'); // view | setup | codes | newCodes | disable
  const [codes, setCodes] = useState([]);
  const [message, setMessage] = useState('');

  const [version, setVersion] = useState(0);
  const load = () => setVersion((v) => v + 1);

  useEffect(() => {
    let active = true;
    api
      .get('/auth/two-step')
      .then((res) => active && setStatus(res.data.twoStep))
      .catch((err) => active && setLoadError(formError(err).message));
    return () => {
      active = false;
    };
  }, [version]);

  if (loadError) return <Alert>{loadError}</Alert>;
  if (!status) {
    return (
      <p role="status" className="text-slate">
        Loading…
      </p>
    );
  }

  const showCodes = (list) => {
    setCodes(list);
    setMode('codes');
    load();
  };

  return (
    <section
      aria-labelledby="two-step-h"
      className="flex max-w-[560px] flex-col gap-5 rounded-card bg-white p-7 shadow-[0_18px_40px_rgb(11_22_32/0.10)]"
    >
      <div className="flex items-start justify-between gap-4">
        <span className="flex flex-col leading-snug">
          <h2 id="two-step-h" className="m-0 text-xl font-semibold tracking-[-0.02em]">
            Two-step sign-in
          </h2>
          <span className="text-[13px] text-slate">A code as well as your password</span>
        </span>
        {status.enabled ? (
          <Tag tone="success">On · {METHOD_LABEL[status.method]}</Tag>
        ) : (
          <Tag>Off</Tag>
        )}
      </div>

      {message && <Alert tone="success">{message}</Alert>}

      {mode === 'codes' && <BackupCodes codes={codes} onDone={() => setMode('view')} />}

      {mode === 'setup' && (
        <Setup
          onEnabled={showCodes}
          onCancel={status.enabled ? () => setMode('view') : undefined}
        />
      )}

      {mode === 'view' && !status.enabled && <Setup onEnabled={showCodes} />}

      {mode !== 'setup' && mode !== 'codes' && status.enabled && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-[15px]">
            <span className="flex flex-col leading-snug">
              <b>Backup codes</b>
              <span className="text-[13px] text-slate">
                {status.backupCodesLeft} of 10 left, for when you lose your phone
              </span>
            </span>
            <Button variant="outline" size="sm" onClick={() => setMode('newCodes')}>
              Make new codes
            </Button>
          </div>
          {mode === 'newCodes' && (
            <PasswordConfirm
              action="/auth/two-step/backup-codes"
              label="Make new codes"
              onDone={(data) => showCodes(data.backupCodes)}
              onCancel={() => setMode('view')}
            />
          )}
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setMessage('');
                setMode('setup');
              }}
            >
              Switch method
            </Button>
            {!status.required && (
              <Button
                variant="ghost"
                size="sm"
                className="text-error"
                onClick={() => setMode('disable')}
              >
                Turn off
              </Button>
            )}
          </div>
          {mode === 'disable' && (
            <PasswordConfirm
              action="/auth/two-step/disable"
              label="Turn off two-step sign-in"
              tone="primary"
              onDone={() => {
                setMode('view');
                setMessage('Two-step sign-in is off.');
                load();
              }}
              onCancel={() => setMode('view')}
            />
          )}
        </>
      )}

      {status.required && (
        <p className="m-0 text-[13px] text-slate">
          Hosts, guides and admins always use two-step sign-in, because their accounts handle
          payouts and private addresses.
        </p>
      )}
    </section>
  );
}
