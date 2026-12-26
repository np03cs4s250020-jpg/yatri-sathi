import { useState } from 'react';
import { ROLE_LABELS } from '../../auth/roles.js';
import api from '../../lib/api.js';
import { formError } from '../../lib/errors.js';
import { monthYear, shortDate } from '../../lib/verification.js';
import { Alert, Avatar, Button, ButtonLink, Modal } from '../ui/index.js';
import { CheckTag, StatusTag } from './UserTags.jsx';

const METHOD = { email: 'email code', totp: 'authenticator app' };

/** One person's details, with suspend and reactivate (US-027). */
export default function UserPanel({ user: u, isSelf, onChanged }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const firstName = u.name.split(' ')[0];
  const hosts = u.role === 'host' || u.role === 'guide';

  async function setSuspended(suspended) {
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.patch(`/admin/users/${u.id}/suspension`, { suspended });
      setConfirming(false);
      onChanged(data.user);
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setBusy(false);
    }
  }

  const rows = [
    ['Email', u.email],
    ['Two-step sign-in', u.twoStep.enabled ? `On · ${METHOD[u.twoStep.method]}` : 'Off'],
    ...(u.isSuspended ? [['Suspended', shortDate(u.suspendedAt)]] : []),
  ];

  return (
    <aside
      aria-labelledby="user-h"
      className="flex flex-col gap-4 rounded-[24px] p-6 shadow-[inset_0_0_0_1.5px_var(--color-line)]"
    >
      <div className="flex items-start gap-4">
        <Avatar user={u} size={64} />
        <span className="flex min-w-0 flex-col gap-1">
          <h2 id="user-h" className="m-0 text-xl leading-tight font-semibold break-words">
            {u.name}
          </h2>
          <span className="text-sm text-slate">
            {[ROLE_LABELS[u.role], u.area || u.country, `joined ${monthYear(u.joinedAt)}`]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <span className="flex flex-wrap gap-2 pt-1">
            <CheckTag user={u} />
            <StatusTag user={u} />
          </span>
        </span>
      </div>

      <dl className="m-0 flex flex-col text-sm">
        {rows.map(([term, value]) => (
          <div key={term} className="flex min-h-9 items-center justify-between gap-4">
            <dt className="flex-none text-slate">{term}</dt>
            <dd className="m-0 min-w-0 text-right font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>

      {error && !confirming && <Alert>{error}</Alert>}

      <div className="flex flex-col gap-2">
        {hosts && !u.isSuspended && (
          <ButtonLink to={`/hosts/${u.id}`} variant="outline" block>
            See public profile
          </ButtonLink>
        )}
        {isSelf || u.role === 'admin' ? (
          <p className="m-0 text-[13px] text-slate">
            {isSelf ? 'This is your account. You can’t suspend it.' : 'Admins can’t be suspended.'}
          </p>
        ) : u.isSuspended ? (
          <Button variant="dark" block disabled={busy} onClick={() => setSuspended(false)}>
            {busy ? 'Reactivating…' : 'Reactivate account'}
          </Button>
        ) : (
          <Button
            variant="outline"
            block
            className="text-error shadow-[inset_0_0_0_1.5px_var(--color-error)]"
            onClick={() => setConfirming(true)}
          >
            Suspend account
          </Button>
        )}
      </div>

      <Modal
        open={confirming}
        onClose={() => {
          setConfirming(false);
          setError(null);
        }}
        title={`Suspend ${u.name}?`}
      >
        <div className="flex flex-col gap-5">
          <p className="m-0 text-ink-2">
            {firstName} will be signed out and can’t sign in again until you reactivate the account.
            {hosts && ' Their profile and listings will be hidden from travellers.'}
          </p>
          {error && <Alert>{error}</Alert>}
          <div className="flex flex-wrap gap-3">
            <Button disabled={busy} onClick={() => setSuspended(true)}>
              {busy ? 'Suspending…' : `Suspend ${firstName}`}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </aside>
  );
}
