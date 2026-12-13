import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import ProtectedRoute from '../auth/ProtectedRoute.jsx';
import HostDashboardPage from './HostDashboardPage.jsx';
import VerificationPage from './VerificationPage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const routes = [
  {
    path: '/host/verification',
    element: (
      <ProtectedRoute roles={['host', 'guide']}>
        <VerificationPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/host',
    element: (
      <ProtectedRoute roles={['host', 'guide']}>
        <HostDashboardPage />
      </ProtectedRoute>
    ),
  },
];

const host = (verificationStatus = 'none') => ({
  id: '2',
  name: 'Asha Gurung',
  role: 'host',
  verificationStatus,
  twoStep: { enabled: true, method: 'email', required: true },
});

const mine = (over = {}) => ({
  status: 'none',
  submittedAt: null,
  reviewedAt: null,
  rejectionReason: null,
  idDocument: { front: false, back: false },
  ...over,
});

/** The signed-in user, then GET /verification/me. */
function serverHas(user, verification) {
  api.get.mockImplementation((url) =>
    Promise.resolve({ data: url === '/auth/me' ? { user } : { verification } }),
  );
}

const jpg = (name = 'front.jpg') => new File(['pixels'], name, { type: 'image/jpeg' });
const front = () => screen.getByLabelText(/Front of your ID/);
const back = () => screen.getByLabelText(/Back of your ID/);

describe('verification page (US-019)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('sends the front and back of the ID and shows it as under review', async () => {
    serverHas(host(), mine());
    api.post.mockResolvedValueOnce({
      data: {
        user: host('pending'),
        verification: mine({
          status: 'pending',
          submittedAt: '2026-12-14T09:00:00Z',
          idDocument: { front: true, back: true },
        }),
      },
    });
    renderWithAuth(routes, { at: '/host/verification' });
    const user = userEvent.setup();

    expect(await screen.findByText('Not sent yet')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Government ID' })).toBeInTheDocument();
    await user.upload(front(), jpg());
    await user.upload(back(), new File(['%PDF'], 'back.pdf', { type: 'application/pdf' }));
    expect(screen.getByText('front.jpg')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send for review' }));

    expect(api.post).toHaveBeenCalledWith('/verification/id', expect.any(FormData));
    const sent = api.post.mock.calls[0][1];
    expect(sent.get('front').name).toBe('front.jpg');
    expect(sent.get('back').name).toBe('back.pdf');
    expect(await screen.findByText(/your ID is with our team/)).toBeInTheDocument();
    expect(screen.getByText('Under review · sent 14 Dec')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send for review' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Front of your ID/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/visible to our team only/)).toHaveLength(2);
  });

  it('asks for the front before sending', async () => {
    serverHas(host(), mine());
    renderWithAuth(routes, { at: '/host/verification' });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Send for review' }));
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByText('Upload the front of your ID')).toBeInTheDocument();
    expect(front()).toHaveAttribute('aria-invalid', 'true');
  });

  it('turns away a wrong file type and a file over 10 MB', async () => {
    serverHas(host(), mine());
    renderWithAuth(routes, { at: '/host/verification' });
    const user = userEvent.setup({ applyAccept: false });
    await screen.findByLabelText(/Front of your ID/);

    await user.upload(front(), new File(['GIF89a'], 'cat.gif', { type: 'image/gif' }));
    expect(screen.getByText('Upload a JPG, PNG or PDF')).toBeInTheDocument();

    // A small file that reports 10 MB + 1 byte (allocating it for real slows the whole suite).
    const big = jpg('big.jpg');
    Object.defineProperty(big, 'size', { value: 10 * 1024 * 1024 + 1 });
    await user.upload(front(), big);
    expect(screen.getByText('Each document must be 10 MB or smaller')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send for review' }));
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows the server’s error', async () => {
    serverHas(host(), mine());
    api.post.mockRejectedValueOnce({
      response: { status: 400, data: { error: 'We couldn’t read that file.' } },
    });
    renderWithAuth(routes, { at: '/host/verification' });
    const user = userEvent.setup();
    await screen.findByLabelText(/Front of your ID/);
    await user.upload(front(), jpg());
    await user.click(screen.getByRole('button', { name: 'Send for review' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t read that file.');
    expect(screen.getByRole('button', { name: 'Send for review' })).toBeEnabled();
  });

  it('after a rejection, shows the team’s note and lets the person upload again', async () => {
    serverHas(
      host('rejected'),
      mine({
        status: 'rejected',
        reviewedAt: '2026-12-04T09:00:00Z',
        rejectionReason: 'The photo is blurry.',
        idDocument: { front: true, back: false },
      }),
    );
    renderWithAuth(routes, { at: '/host/verification' });
    expect(await screen.findByText('Needs new documents')).toBeInTheDocument();
    expect(screen.getByText(/Note from our team \(4 Dec\)/)).toBeInTheDocument();
    expect(screen.getByText('The photo is blurry.')).toBeInTheDocument();
    expect(front()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send for review' })).toBeInTheDocument();
  });

  it('shows an approved ID without any upload controls', async () => {
    serverHas(
      host('approved'),
      mine({
        status: 'approved',
        submittedAt: '2026-12-02T09:00:00Z',
        reviewedAt: '2026-12-03T09:00:00Z',
        idDocument: { front: true, back: false },
      }),
    );
    renderWithAuth(routes, { at: '/host/verification' });
    expect(await screen.findByText('Approved · 3 Dec')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send for review' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Back of your ID/)).not.toBeInTheDocument();
  });

  it('explains that documents stay private', async () => {
    serverHas(host(), mine());
    renderWithAuth(routes, { at: '/host/verification' });
    const steps = await screen.findByRole('list');
    expect(within(steps).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText(/Travellers never see them/)).toBeInTheDocument();
  });

  it('keeps travellers out', async () => {
    serverHas({ ...host(), role: 'traveller' }, mine());
    renderWithAuth(routes, { at: '/host/verification' });
    expect(
      await screen.findByRole('heading', { name: "You don't have access to this page" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Government ID' })).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith('/verification/me');
  });
});

describe('host dashboard link', () => {
  beforeEach(() => vi.resetAllMocks());

  it.each([
    ['none', 'Get verified'],
    ['rejected', 'Upload again'],
  ])('a %s host gets a "%s" link to the verification page', async (status, name) => {
    serverHas(host(status), mine({ status }));
    renderWithAuth(routes, { at: '/host' });
    expect(await screen.findByRole('link', { name })).toHaveAttribute('href', '/host/verification');
  });

  it('a pending host has no link', async () => {
    serverHas(host('pending'), mine({ status: 'pending' }));
    renderWithAuth(routes, { at: '/host' });
    await screen.findByText('Under review');
    expect(screen.queryByRole('link', { name: /Get verified/ })).not.toBeInTheDocument();
  });
});
