import { useAuth } from '../auth/useAuth.js';
import { ROLE_LABELS } from '../auth/roles.js';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';

const STATUS_TEXT = {
  none: {
    badge: <Badge variant="warning">Not verified</Badge>,
    text: 'Get verified so travellers can book with you. Upload your ID (and your trekking licence if you are a guide); an admin will review it.',
  },
  pending: {
    badge: <Badge variant="neutral">Under review</Badge>,
    text: 'Thanks! An admin is reviewing your documents. We will let you know when you are verified.',
  },
  approved: {
    badge: <Badge variant="verified">Verified</Badge>,
    text: 'You are verified. Travellers see a verified badge on your profile.',
  },
  rejected: {
    badge: <Badge variant="error">Not approved</Badge>,
    text: 'Your documents were not approved. Please check the reason and upload them again.',
  },
};

export default function HostDashboardPage() {
  const { user } = useAuth();
  const status = STATUS_TEXT[user?.verificationStatus] ?? STATUS_TEXT.none;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-muted">{ROLE_LABELS[user?.role]} dashboard</p>
      <h1 className="mt-1 text-3xl font-semibold">Namaste, {user?.name}</h1>

      <Card className="mt-6" aria-labelledby="verify-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="verify-heading" className="text-xl font-semibold">
            Verification
          </h2>
          {status.badge}
        </div>
        <p className="mt-2 text-muted">{status.text}</p>
        {user?.verificationStatus !== 'approved' && user?.verificationStatus !== 'pending' && (
          <Button variant="secondary" className="mt-4" disabled title="Coming in Sprint 2">
            Get verified (coming soon)
          </Button>
        )}
      </Card>

      <Card className="mt-6">
        <h2 className="text-xl font-semibold">Your listings</h2>
        <p className="mt-2 text-muted">You have no listings yet.</p>
      </Card>
    </main>
  );
}
