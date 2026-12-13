import { useAuth } from '../auth/useAuth.js';
import { ROLE_LABELS } from '../auth/roles.js';
import { Sathi } from '../components/brand/index.js';
import { ButtonLink, Icon, Tag } from '../components/ui/index.js';

const STATUS = {
  none: {
    tag: <Tag tone="warning">Not verified</Tag>,
    text: 'Get verified so travellers can book with you. Upload your ID (and your trekking licence if you are a guide); an admin will review it.',
  },
  pending: {
    tag: <Tag>Under review</Tag>,
    text: 'Thanks! An admin is reviewing your documents. We will let you know when you are verified.',
  },
  approved: {
    tag: <Tag tone="verified">Verified</Tag>,
    text: 'You are verified. Travellers see a verified badge on your profile.',
  },
  rejected: {
    tag: <Tag tone="error">Not approved</Tag>,
    text: 'Your documents were not approved. Please check the reason and upload them again.',
  },
};

const today = () =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(),
  );

export default function HostDashboardPage() {
  const { user } = useAuth();
  const status = STATUS[user?.verificationStatus] ?? STATUS.none;
  const firstName = user?.name?.split(' ')[0];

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
              You have no listings yet. Once you’re verified, you can add your first experience or
              trek.
            </p>
          </div>
        </section>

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
          {user?.verificationStatus !== 'approved' && user?.verificationStatus !== 'pending' && (
            <ButtonLink to="/host/verification" variant="dark" size="sm" className="self-start">
              <Icon name="upload" size={18} />
              {user?.verificationStatus === 'rejected' ? 'Upload again' : 'Get verified'}
            </ButtonLink>
          )}
        </section>
      </div>
    </div>
  );
}
