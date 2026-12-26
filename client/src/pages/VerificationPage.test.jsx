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
  licence: null,
  ...over,
});

/** The signed-in user, then GET /verification/me. */
function serverHas(user, verification) {
  api.get.mockImplementation((url) =>
    Promise.resolve({ data: url === '/auth/me' ? { user } : { verification } }),
  );
}

const guide = (verificationStatus = 'none') => ({ ...host(verificationStatus), role: 'guide' });
const noLicence = { number: null, expiry: null, document: false };
const nextYear = `${new Date().getFullYear() + 1}-03-31`;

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

    expect(api.post).toHaveBeenCalledWith('/verification', expect.any(FormData));
    const sent = api.post.mock.calls[0][1];
    expect(sent.get('front').name).toBe('front.jpg');
    expect(sent.get('back').name).toBe('back.pdf');
    expect(await screen.findByText(/your ID is with our team/)).toBeInTheDocument();
    expect(screen.getByText('Pending review · sent 14 Dec')).toBeInTheDocument();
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

describe('trekking guide licence (US-020)', () => {
  beforeEach(() => vi.resetAllMocks());
  const number = () => screen.getByLabelText(/Licence number/);
  const expiry = () => screen.getByLabelText(/Expiry date/);
  const photo = () => screen.getByLabelText(/Licence photo/);

  it('sends the licence number, expiry and photo with the ID', async () => {
    serverHas(guide(), mine({ licence: noLicence }));
    api.post.mockResolvedValueOnce({
      data: {
        user: guide('pending'),
        verification: mine({
          status: 'pending',
          submittedAt: '2026-12-14T09:00:00Z',
          idDocument: { front: true, back: false },
          licence: { number: 'TG-04417', expiry: nextYear, document: true },
        }),
      },
    });
    renderWithAuth(routes, { at: '/host/verification' });
    const user = userEvent.setup();

    expect(
      await screen.findByRole('heading', { name: 'Trekking guide licence' }),
    ).toBeInTheDocument();
    await user.upload(front(), jpg());
    await user.type(number(), ' TG-04417 ');
    await user.type(expiry(), nextYear);
    await user.upload(photo(), jpg('licence.jpg'));
    await user.click(screen.getByRole('button', { name: 'Send for review' }));

    const sent = api.post.mock.calls[0][1];
    expect(api.post).toHaveBeenCalledWith('/verification', expect.any(FormData));
    expect(sent.get('licenceNo')).toBe('TG-04417');
    expect(sent.get('licenceExpiry')).toBe(nextYear);
    expect(sent.get('licence').name).toBe('licence.jpg');
    expect(sent.get('front').name).toBe('front.jpg');
    expect(await screen.findByText(/your ID and licence are with our team/)).toBeInTheDocument();
    // Once sent, the details are shown, not editable.
    expect(screen.queryByLabelText(/Licence number/)).not.toBeInTheDocument();
    expect(screen.getByText('TG-04417')).toBeInTheDocument();
    expect(screen.getByText(`31 Mar ${nextYear.slice(0, 4)}`)).toBeInTheDocument();
  });

  it('asks for every licence detail before sending', async () => {
    serverHas(guide(), mine({ licence: noLicence }));
    renderWithAuth(routes, { at: '/host/verification' });
    const user = userEvent.setup();
    await screen.findByLabelText(/Licence number/);
    await user.upload(front(), jpg());
    await user.click(screen.getByRole('button', { name: 'Send for review' }));

    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByText('Enter your licence number')).toBeInTheDocument();
    expect(screen.getByText('Enter the expiry date')).toBeInTheDocument();
    expect(screen.getByText('Upload a photo of your licence')).toBeInTheDocument();
    expect(number()).toHaveAttribute('aria-invalid', 'true');
  });

  it('turns away an expired licence', async () => {
    serverHas(guide(), mine({ licence: noLicence }));
    renderWithAuth(routes, { at: '/host/verification' });
    const user = userEvent.setup();
    await screen.findByLabelText(/Licence number/);
    await user.upload(front(), jpg());
    await user.type(number(), 'TG-04417');
    await user.type(expiry(), `${new Date().getFullYear() - 1}-12-31`);
    await user.upload(photo(), jpg('licence.jpg'));
    await user.click(screen.getByRole('button', { name: 'Send for review' }));
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByText('Licence has expired')).toBeInTheDocument();
  });

  it('shows the server’s message beside the field', async () => {
    serverHas(guide(), mine({ licence: noLicence }));
    api.post.mockRejectedValueOnce({
      response: {
        status: 400,
        data: { error: 'Licence has expired', fields: { licenceExpiry: 'Licence has expired' } },
      },
    });
    renderWithAuth(routes, { at: '/host/verification' });
    const user = userEvent.setup();
    await screen.findByLabelText(/Licence number/);
    await user.upload(front(), jpg());
    await user.type(number(), 'TG-04417');
    await user.type(expiry(), nextYear);
    await user.upload(photo(), jpg('licence.jpg'));
    await user.click(screen.getByRole('button', { name: 'Send for review' }));
    expect(await screen.findAllByText('Licence has expired')).toHaveLength(2);
    expect(expiry()).toHaveAttribute('aria-invalid', 'true');
  });

  it('after a rejection, keeps what was sent and needs only the new licence photo', async () => {
    serverHas(
      guide('rejected'),
      mine({
        status: 'rejected',
        submittedAt: '2026-12-02T09:00:00Z',
        reviewedAt: '2026-12-04T09:00:00Z',
        rejectionReason: 'The licence number is hard to read.',
        idDocument: { front: true, back: true },
        licence: { number: 'TG-04417', expiry: nextYear, document: true },
      }),
    );
    api.post.mockResolvedValueOnce({
      data: { user: guide('pending'), verification: mine({ status: 'pending' }) },
    });
    renderWithAuth(routes, { at: '/host/verification' });
    const user = userEvent.setup();

    expect(await screen.findByText('The licence number is hard to read.')).toBeInTheDocument();
    expect(number()).toHaveValue('TG-04417');
    expect(expiry()).toHaveValue(nextYear);
    expect(screen.getAllByText(/upload again only if our note asks/)).toHaveLength(3);
    await user.upload(photo(), jpg('sharper.jpg'));
    await user.click(screen.getByRole('button', { name: 'Send for review' }));

    const sent = api.post.mock.calls[0][1];
    expect(sent.get('licence').name).toBe('sharper.jpg');
    expect(sent.get('front')).toBeNull();
    expect(sent.get('licenceNo')).toBe('TG-04417');
  });

  it('explains the guide’s steps', async () => {
    serverHas(guide(), mine({ licence: noLicence }));
    renderWithAuth(routes, { at: '/host/verification' });
    expect(await screen.findByText('You upload your ID and licence.')).toBeInTheDocument();
  });

  it('hides the licence section from hosts', async () => {
    serverHas(host(), mine());
    renderWithAuth(routes, { at: '/host/verification' });
    await screen.findByRole('heading', { name: 'Government ID' });
    expect(
      screen.queryByRole('heading', { name: 'Trekking guide licence' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Licence number/)).not.toBeInTheDocument();
    expect(screen.getByText('You upload your government ID.')).toBeInTheDocument();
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
    await screen.findByText('Pending review');
    expect(screen.queryByRole('link', { name: /Get verified/ })).not.toBeInTheDocument();
  });
});

describe('renewing a licence (US-028)', () => {
  beforeEach(() => vi.resetAllMocks());
  const approvedUntil = `${new Date().getFullYear()}-01-18`;
  const expired = mine({
    status: 'approved',
    canRenew: true,
    idDocument: { front: true, back: false },
    licence: {
      number: 'TG-04417',
      expiry: approvedUntil,
      document: true,
      state: 'expired',
      approvedUntil,
      daysLeft: -4,
    },
  });

  it('asks only for the renewed licence and its new date', async () => {
    serverHas(guide('approved'), expired);
    api.post.mockResolvedValueOnce({
      data: {
        user: guide('pending'),
        verification: {
          ...expired,
          status: 'pending',
          canRenew: false,
          submittedAt: '2026-12-26T09:00:00Z',
        },
      },
    });
    renderWithAuth(routes, { at: '/host/verification' });
    const user = userEvent.setup();

    expect(await screen.findByText(/Your ID is already checked/)).toBeInTheDocument();
    expect(screen.getByText('You upload your renewed licence.')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Front of your ID/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Licence number/)).toHaveValue('TG-04417');
    const date = screen.getByLabelText(/Expiry date/);
    expect(date).toHaveValue('');

    await user.type(date, nextYear);
    await user.click(screen.getByRole('button', { name: 'Send for review' }));
    expect(screen.getByText('Upload a photo of your licence')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();

    await user.upload(screen.getByLabelText(/Licence photo/), jpg('new.jpg'));
    await user.click(screen.getByRole('button', { name: 'Send for review' }));
    const sent = api.post.mock.calls[0][1];
    expect([...sent.keys()].sort()).toEqual(['licence', 'licenceExpiry', 'licenceNo']);
    expect(await screen.findByText(/renewed licence is with our team/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send for review' })).not.toBeInTheDocument();
  });

  it('has nothing to send while the licence has time left', async () => {
    serverHas(guide('approved'), {
      ...expired,
      canRenew: false,
      licence: { ...expired.licence, state: 'valid', approvedUntil: '2032-03-31', daysLeft: 1900 },
    });
    renderWithAuth(routes, { at: '/host/verification' });
    expect(await screen.findByText('TG-04417')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send for review' })).not.toBeInTheDocument();
  });
});
