import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import AdminVerificationPage from './AdminVerificationPage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

const routes = [{ path: '/admin/verification', element: <AdminVerificationPage /> }];
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000 - 1000).toISOString();

const dawa = {
  id: 'g1',
  name: 'Dawa Sherpa',
  role: 'guide',
  area: 'Kathmandu',
  status: 'pending',
  submittedAt: daysAgo(3),
  reviewedAt: null,
};
const ram = {
  ...dawa,
  id: 'h1',
  name: 'Ram Prajapati',
  role: 'host',
  area: 'Bhaktapur',
  submittedAt: daysAgo(1),
};
const detailOf = (item) => ({
  ...item,
  email: `${item.id}@example.com`,
  joinedAt: '2026-11-03T00:00:00Z',
  documents: [
    { kind: 'front', type: 'image' },
    ...(item.role === 'guide' ? [{ kind: 'licence', type: 'pdf' }] : []),
  ],
  licence: item.role === 'guide' ? { number: 'TG-04417', expiry: '2032-03-31' } : null,
  rejectionReason: null,
  reviewedBy: null,
});

/** GET /admin/verifications?status=…, one person's detail, and document links. */
function serverHas(lists) {
  const counts = Object.fromEntries(
    ['pending', 'approved', 'rejected'].map((s) => [s, lists[s]?.length ?? 0]),
  );
  api.get.mockImplementation(async (url, config) => {
    if (url === '/auth/me') return { data: { user: { id: 'a', name: 'Anil', role: 'admin' } } };
    if (url === '/admin/verifications') {
      const items = lists[config.params.status] ?? [];
      return { data: { items, counts, page: 1, pages: 1, total: items.length } };
    }
    if (url.includes('/documents/'))
      return { data: { url: `https://files.example.com${url}?signed`, expiresInSeconds: 300 } };
    const id = url.split('/').at(-1);
    return {
      data: {
        verification: detailOf(
          Object.values(lists)
            .flat()
            .find((i) => i.id === id),
        ),
      },
    };
  });
}

beforeAll(() => {
  // jsdom has no <dialog> methods.
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function close() {
    this.open = false;
  };
});

describe('verification queue (US-022)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('lists who is waiting in the order the API gives, and opens the first', async () => {
    serverHas({ pending: [dawa, ram] });
    renderWithAuth(routes, { at: '/admin/verification' });

    const list = within(await screen.findByRole('list', { name: 'Requests' }));
    const rows = list.getAllByRole('button');
    expect(rows[0]).toHaveTextContent(/Dawa Sherpa.*Guide · Kathmandu.*3 days waiting/);
    expect(rows[1]).toHaveTextContent(/Ram Prajapati.*Host · Bhaktapur.*1 day waiting/);
    expect(rows[0]).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Waiting · 2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    expect(await screen.findByRole('heading', { name: 'Dawa Sherpa' })).toBeInTheDocument();
    expect(screen.getByText('TG-04417')).toBeInTheDocument();
    expect(screen.getByText('31 Mar 2032')).toBeInTheDocument();
  });

  it('shows another person, without licence details for a host', async () => {
    serverHas({ pending: [dawa, ram] });
    renderWithAuth(routes, { at: '/admin/verification' });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Ram Prajapati/ }));
    expect(await screen.findByRole('heading', { name: 'Ram Prajapati' })).toBeInTheDocument();
    expect(screen.queryByText('Licence number')).not.toBeInTheDocument();
  });

  it('asks for a document link only when it is opened, and drops it on close', async () => {
    serverHas({ pending: [dawa] });
    renderWithAuth(routes, { at: '/admin/verification' });
    const user = userEvent.setup();
    const open = await screen.findByRole('button', { name: 'Open ID · front' });
    expect(api.get).not.toHaveBeenCalledWith(expect.stringContaining('/documents/'));

    await user.click(open);
    expect(api.get).toHaveBeenCalledWith('/admin/verifications/g1/documents/front');
    expect(await screen.findByRole('img', { name: 'ID · front' })).toHaveAttribute(
      'src',
      'https://files.example.com/admin/verifications/g1/documents/front?signed',
    );
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('img', { name: 'ID · front' })).not.toBeInTheDocument();
  });

  it('gives a PDF a link instead of a picture', async () => {
    serverHas({ pending: [dawa] });
    renderWithAuth(routes, { at: '/admin/verification' });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Open Guide licence' }));
    expect(await screen.findByRole('link', { name: 'Open the PDF in a new tab' })).toHaveAttribute(
      'href',
      expect.stringContaining('/documents/licence?signed'),
    );
  });

  it('says so when nothing is waiting, and can show approved requests', async () => {
    serverHas({ pending: [], approved: [{ ...ram, status: 'approved', reviewedAt: daysAgo(1) }] });
    renderWithAuth(routes, { at: '/admin/verification' });
    const user = userEvent.setup();
    expect(await screen.findByText(/Nothing to review/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approved · 1' }));
    expect(await screen.findByRole('heading', { name: 'Ram Prajapati' })).toBeInTheDocument();
  });

  it('shows the server’s error', async () => {
    api.get.mockRejectedValue({ response: { status: 500, data: { error: 'Try again.' } } });
    renderWithAuth(routes, { at: '/admin/verification' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Try again.');
  });
});

describe('approve or reject (US-023)', () => {
  beforeEach(() => vi.resetAllMocks());

  /** Opens Ram's request; the API then answers PATCH with the decision and an empty queue. */
  async function openRam() {
    serverHas({ pending: [ram] });
    renderWithAuth(routes, { at: '/admin/verification' });
    await screen.findByRole('heading', { name: 'Ram Prajapati' });
    api.patch.mockImplementation(async (url, body) => {
      serverHas({ pending: [], [body.decision]: [{ ...ram, status: body.decision }] });
      return { data: { verification: { ...detailOf(ram), status: body.decision } } };
    });
    return userEvent.setup();
  }

  it('approves once every check is ticked, then moves on', async () => {
    const user = await openRam();
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Tick every check before you approve.');
    expect(api.patch).not.toHaveBeenCalled();

    for (const box of screen.getAllByRole('checkbox')) await user.click(box);
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    expect(api.patch).toHaveBeenCalledWith('/admin/verifications/h1', {
      decision: 'approved',
      submittedAt: ram.submittedAt,
    });
    expect(await screen.findByText('Ram Prajapati is approved.')).toBeInTheDocument();
    expect(await screen.findByText(/Nothing to review/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approved · 1' })).toBeInTheDocument();
  });

  it('cannot reject without a note', async () => {
    const user = await openRam();
    const note = screen.getByLabelText(/Note to Ram/);
    await user.type(note, '   ');
    await user.click(screen.getByRole('button', { name: 'Reject with note' }));
    expect(note).toHaveAccessibleDescription('Say what needs to be fixed');
    expect(api.patch).not.toHaveBeenCalled();

    await user.type(note, 'The photo is blurry.');
    await user.click(screen.getByRole('button', { name: 'Reject with note' }));
    expect(api.patch).toHaveBeenCalledWith('/admin/verifications/h1', {
      decision: 'rejected',
      reason: 'The photo is blurry.',
      submittedAt: ram.submittedAt,
    });
    expect(await screen.findByText('Ram Prajapati will see your note.')).toBeInTheDocument();
  });

  it('shows the message when another admin was faster', async () => {
    const user = await openRam();
    api.patch.mockRejectedValue({
      response: { status: 409, data: { error: 'This request has changed.' } },
    });
    await user.type(screen.getByLabelText(/Note to Ram/), 'Blurry');
    await user.click(screen.getByRole('button', { name: 'Reject with note' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This request has changed.');
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
  });

  it('has no decision to make on a decided request', async () => {
    serverHas({ approved: [{ ...ram, status: 'approved', reviewedAt: daysAgo(1) }] });
    renderWithAuth(routes, { at: '/admin/verification?status=approved' });
    await screen.findByRole('heading', { name: 'Ram Prajapati' });
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });
});
