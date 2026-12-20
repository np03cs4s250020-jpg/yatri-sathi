import { useEffect, useState } from 'react';
import { useAuth } from '../auth/useAuth.js';
import { ROLE_LABELS } from '../auth/roles.js';
import { Sathi } from '../components/brand/index.js';
import { ButtonLink, Icon, Tag } from '../components/ui/index.js';
import api from '../lib/api.js';
import { shortDate } from '../lib/verification.js';

const STATUS = {
  none: {
    tag: <Tag tone="warning">Not verified</Tag>,
    text: 'Get verified so travellers can book with you. Upload your ID (and your trekking licence if you are a guide); an admin will review it.',
  },
  pending: {
    tag: <Tag>Pending review</Tag>,
    text: 'Thanks! Our team is checking your documents, usually within 2 working days. We will let you know when you are verified.',
  },
  approved: {
    tag: <Tag tone="verified">Verified</Tag>,
    text: 'Travellers see a verified badge on your profile, and you can add listings.',
  },
  rejected: {
    tag: <Tag tone="error">Not approved</Tag>,
    text: 'Our team could not approve your documents yet. Check their note, then send them again.',
  },
};

const today = () =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(),
  );

/** The status card (US-021): what to do next, with the team's note after a rejection. */
function VerificationCard({ verification: v }) {
  const status = STATUS[v.status] ?? STATUS.none;
  return (
    <section
      aria-labelledby="verify-heading"
      className="flex flex-col gap-3 rounded-panel bg-mist p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="verify-heading" className="m-0 text-xl font-semibold tracking-[-0.02em]">
          Verification
        </h2>
        {status.tag}
      </div>
      <p className="m-0 text-[15px] text-ink-2">{status.text}</p>
      {v.status === 'pending' && v.submittedAt && (
        <span className="flex items-center gap-2 text-sm">
          <Icon name="doc" size={18} className="text-slate" />
          Sent {shortDate(v.submittedAt)}
        </span>
      )}
      {v.status === 'approved' && v.reviewedAt && (
        <span className="flex items-center gap-2 text-sm">
          <Icon name="check" size={18} className="text-success" />
          Approved · {shortDate(v.reviewedAt)}
        </span>
      )}
      {v.status === 'rejected' && v.rejectionReason && (
        <div className="flex items-start gap-3 rounded-2xl bg-error-tint px-4 py-3.5">
          <Icon name="alert" size={20} className="mt-0.5 text-error" />
          <span className="text-sm">
            <b>Note from our team{v.reviewedAt ? ` (${shortDate(v.reviewedAt)})` : ''}:</b>{' '}
            {v.rejectionReason}
          </span>
        </div>
      )}
      {(v.status === 'none' || v.status === 'rejected') && (
        <ButtonLink to="/host/verification" variant="dark" size="sm" className="self-start">
          <Icon name="upload" size={18} />
          {v.status === 'rejected' ? 'Upload again' : 'Get verified'}
        </ButtonLink>
      )}
    </section>
  );
}

export default function HostDashboardPage() {
  const { user, setUser } = useAuth();
  const [verification, setVerification] = useState(null);
  const firstName = user?.name?.split(' ')[0];
  // Until the details load (or if they can't), the status from sign-in is enough.
  const v = verification ?? { status: user?.verificationStatus ?? 'none' };

  useEffect(() => {
    let live = true;
    api
      .get('/verification/me')
      .then(({ data }) => {
        if (!live) return;
        setVerification(data.verification);
        // An admin may have decided since sign-in: keep the rest of the app in step.
        if (user && data.verification.status !== user.verificationStatus) {
          setUser({ ...user, verificationStatus: data.verification.status });
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
    // Load once per visit; `user` only seeds the comparison above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold tracking-[0.1em] text-slate uppercase">
          {ROLE_LABELS[user?.role]} · Namaste, {firstName}
        </span>
        <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">
          Today is {today()}
        </h1>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section
          aria-labelledby="listings-h"
          className="flex flex-col gap-4 rounded-panel p-6 shadow-[inset_0_0_0_1.5px_var(--color-line)]"
        >
          <h2 id="listings-h" className="m-0 text-xl font-semibold tracking-[-0.02em]">
            Your listings
          </h2>
          <div className="flex items-end gap-3">
            <Sathi size={44} expression="thinking" />
            <p className="bubble m-0 bg-marigold-tint">
              {v.status === 'approved'
                ? 'You have no listings yet. You’re verified, so your first experience or trek can go live once you add it.'
                : 'You have no listings yet. Once you’re verified, you can add your first experience or trek.'}
            </p>
          </div>
        </section>

        <VerificationCard verification={v} />
      </div>
    </div>
  );
}
