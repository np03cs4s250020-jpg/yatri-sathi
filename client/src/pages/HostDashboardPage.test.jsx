import { screen, within } from '@testing-library/react';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import ProtectedRoute from '../auth/ProtectedRoute.jsx';
import HostDashboardPage from './HostDashboardPage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const routes = [
  {
    path: '/host',
    element: (
      <ProtectedRoute roles={['host', 'guide']}>
        <HostDashboardPage />
      </ProtectedRoute>
    ),
  },
  { path: '/host/security', element: <p>Turn on two-step</p> },
];

/** The signed-in user, then GET /verification/me (the user's own status unless given). */
function signedInAs(user, verification = {}) {
  api.get.mockImplementation((url) =>
    Promise.resolve({
      data:
        url === '/auth/me'
          ? { user }
          : {
              verification: {
                status: user.verificationStatus ?? 'none',
                submittedAt: null,
                reviewedAt: null,
                rejectionReason: null,
                ...verification,
              },
            },
    }),
  );
}

const asha = (verificationStatus = 'none', role = 'host') => ({
  id: '2',
  name: 'Asha Gurung',
  role,
  verificationStatus,
  twoStep: { enabled: true, method: 'email', required: true },
});

describe('host dashboard', () => {
  beforeEach(() => vi.resetAllMocks());

  it.each(['host', 'guide'])(
    'a %s with two-step on sees a prompt to get verified',
    async (role) => {
      signedInAs({
        id: '2',
        name: 'Asha Gurung',
        role,
        verificationStatus: 'none',
        twoStep: { enabled: true, method: 'email', required: true },
      });
      renderWithAuth(routes, { at: '/host' });

      expect(await screen.findByRole('heading', { name: 'Verification' })).toBeInTheDocument();
      expect(screen.getByText('Not verified')).toBeInTheDocument();
      expect(screen.getByText(/Get verified so travellers can book with you/)).toBeInTheDocument();
      expect(screen.getByText(/Namaste, Asha/)).toBeInTheDocument();
    },
  );

  it('sends a host without two-step to set it up first', async () => {
    signedInAs({
      id: '2',
      name: 'Asha',
      role: 'host',
      twoStep: { enabled: false, method: null, required: true },
    });
    renderWithAuth(routes, { at: '/host' });
    expect(await screen.findByText('Turn on two-step')).toBeInTheDocument();
  });
});

describe('verification status card (US-021)', () => {
  beforeEach(() => vi.resetAllMocks());
  const card = async () =>
    within((await screen.findByRole('heading', { name: 'Verification' })).closest('section'));

  it('shows "Pending review" with the date it was sent, and no way to send again', async () => {
    signedInAs(asha('pending'), { submittedAt: '2026-12-14T09:00:00Z' });
    renderWithAuth(routes, { at: '/host' });
    const c = await card();
    expect(c.getByText('Pending review')).toBeInTheDocument();
    expect(await c.findByText('Sent 14 Dec')).toBeInTheDocument();
    expect(c.queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows the reason for a rejection and a link to send the documents again', async () => {
    signedInAs(asha('rejected', 'guide'), {
      reviewedAt: '2026-12-04T09:00:00Z',
      rejectionReason: 'The licence photo is blurry.',
    });
    renderWithAuth(routes, { at: '/host' });
    const c = await card();
    expect(c.getByText('Not approved')).toBeInTheDocument();
    expect(await c.findByText('The licence photo is blurry.')).toBeInTheDocument();
    expect(c.getByText(/Note from our team \(4 Dec\)/)).toBeInTheDocument();
    expect(c.getByRole('link', { name: 'Upload again' })).toHaveAttribute(
      'href',
      '/host/verification',
    );
  });

  it('shows "Verified" once approved, and says listings can be added', async () => {
    signedInAs(asha('approved'), { reviewedAt: '2026-12-03T09:00:00Z' });
    renderWithAuth(routes, { at: '/host' });
    const c = await card();
    expect(c.getByText('Verified')).toBeInTheDocument();
    expect(await c.findByText('Approved · 3 Dec')).toBeInTheDocument();
    expect(c.getByText(/you can add listings/)).toBeInTheDocument();
    expect(c.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(/You’re verified, so your first experience/)).toBeInTheDocument();
  });

  it('picks up a decision made since sign-in', async () => {
    signedInAs(asha('pending'), { status: 'rejected', rejectionReason: 'Name does not match.' });
    renderWithAuth(routes, { at: '/host' });
    const c = await card();
    expect(await c.findByText('Not approved')).toBeInTheDocument();
    expect(c.getByText('Name does not match.')).toBeInTheDocument();
    expect(c.queryByText('Pending review')).not.toBeInTheDocument();
  });
});

describe('licence expiry on the dashboard (US-028)', () => {
  beforeEach(() => vi.resetAllMocks());
  const card = async () =>
    within((await screen.findByRole('heading', { name: 'Verification' })).closest('section'));
  const licence = (over) => ({
    number: 'TG-04417',
    document: true,
    approvedUntil: '2027-01-18',
    ...over,
  });

  it('reminds a guide 30 days before and links to the renewal', async () => {
    signedInAs(asha('approved', 'guide'), {
      canRenew: true,
      licence: licence({ state: 'expiring', daysLeft: 23 }),
    });
    renderWithAuth(routes, { at: '/host' });
    const c = await card();
    expect(await c.findByText('Your licence expires in 23 days')).toBeInTheDocument();
    expect(c.getByText('Verified')).toBeInTheDocument();
    expect(c.getByRole('link', { name: 'Upload renewed licence' })).toHaveAttribute(
      'href',
      '/host/verification',
    );
  });

  it('asks for a renewed licence once it has expired', async () => {
    signedInAs(asha('approved', 'guide'), {
      canRenew: true,
      reviewedAt: '2026-01-03T09:00:00Z',
      licence: licence({ state: 'expired', daysLeft: -4 }),
    });
    renderWithAuth(routes, { at: '/host' });
    const c = await card();
    expect(await c.findByText('Licence expired')).toBeInTheDocument();
    expect(c.getByText(/no longer see your licence badge/)).toBeInTheDocument();
    expect(c.queryByText('Verified')).not.toBeInTheDocument();
    expect(c.getByRole('link', { name: 'Upload renewed licence' })).toBeInTheDocument();
  });

  it('says the badge stays while a renewal is checked', async () => {
    signedInAs(asha('pending', 'guide'), {
      canRenew: false,
      licence: licence({ state: 'expiring', daysLeft: 23 }),
    });
    renderWithAuth(routes, { at: '/host' });
    const c = await card();
    expect(
      await c.findByText('Travellers still see your badge until 18 Jan 2027.'),
    ).toBeInTheDocument();
    expect(c.queryByRole('link')).not.toBeInTheDocument();
  });

  it('says nothing about a licence with time left', async () => {
    signedInAs(asha('approved', 'guide'), {
      canRenew: false,
      licence: licence({ state: 'valid', daysLeft: 400 }),
    });
    renderWithAuth(routes, { at: '/host' });
    const c = await card();
    expect(await c.findByText('Verified')).toBeInTheDocument();
    expect(c.queryByText(/expires/)).not.toBeInTheDocument();
  });
});
