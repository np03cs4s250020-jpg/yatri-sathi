import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import AdminUsersPage from './AdminUsersPage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

const routes = [{ path: '/admin/users', element: <AdminUsersPage /> }];
const person = (over) => ({
  id: 'u1',
  name: 'Emma Clarke',
  email: 'emma@example.com',
  role: 'traveller',
  area: null,
  country: 'United Kingdom',
  avatarUrl: null,
  joinedAt: '2026-10-02T00:00:00Z',
  emailVerified: true,
  verificationStatus: 'none',
  twoStep: { enabled: false, method: null },
  isSuspended: false,
  suspendedAt: null,
  ...over,
});
const emma = person({});
const sita = person({
  id: 'u2',
  name: 'Sita Gurung',
  email: 'sita@example.com',
  role: 'host',
  area: 'Pokhara',
  verificationStatus: 'approved',
  twoStep: { enabled: true, method: 'email' },
});
const anil = person({ id: 'a1', name: 'Anil Shrestha', email: 'anil@example.com', role: 'admin' });
const maya = person({ id: 'a2', name: 'Maya Rai', email: 'maya@example.com', role: 'admin' });

let people;
function serverHas(list, paging = {}) {
  people = list;
  api.get.mockImplementation(async (url, config) => {
    if (url === '/auth/me') return { data: { user: { id: 'a1', name: 'Anil', role: 'admin' } } };
    const { q, role, suspended } = config.params;
    const items = people.filter(
      (u) =>
        (!q || `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase())) &&
        (!role || u.role === role) &&
        (!suspended || u.isSuspended),
    );
    const count = (role) => people.filter((u) => u.role === role).length;
    return {
      data: {
        items,
        counts: {
          all: people.length,
          traveller: count('traveller'),
          host: count('host'),
          guide: count('guide'),
          admin: count('admin'),
          suspended: people.filter((u) => u.isSuspended).length,
        },
        page: config.params.page,
        pages: 1,
        total: items.length,
        ...paging,
      },
    };
  });
  api.patch.mockImplementation(async (url, { suspended }) => {
    const id = url.split('/').at(-2);
    people = people.map((u) =>
      u.id === id
        ? { ...u, isSuspended: suspended, suspendedAt: suspended ? '2026-12-26T00:00:00Z' : null }
        : u,
    );
    return { data: { user: people.find((u) => u.id === id) } };
  });
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function close() {
    this.open = false;
  };
});

describe('admin users (US-027)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('lists people with their role, checks and status', async () => {
    serverHas([emma, sita]);
    renderWithAuth(routes, { at: '/admin/users' });
    const row = within((await screen.findByText('Sita Gurung')).closest('tr'));
    expect(row.getByText('Host')).toBeInTheDocument();
    expect(row.getByText('ID checked')).toBeInTheDocument();
    expect(row.getByText('Active')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hosts · 1' })).toBeInTheDocument();
  });

  it('searches once typing stops, and filters by role', async () => {
    serverHas([emma, sita]);
    renderWithAuth(routes, { at: '/admin/users' });
    const user = userEvent.setup();
    await screen.findByText('Emma Clarke');
    api.get.mockClear();
    await user.type(screen.getByLabelText('Search by name or email'), 'sita');
    await waitFor(() => expect(screen.queryByText('Emma Clarke')).not.toBeInTheDocument());
    expect(api.get.mock.calls).toEqual([['/admin/users', { params: { q: 'sita', page: 1 } }]]);

    await user.click(screen.getByRole('button', { name: 'Travellers · 1' }));
    expect(await screen.findByText('Nobody matches this search.')).toBeInTheDocument();
  });

  it('asks before suspending, then shows the person as suspended', async () => {
    serverHas([emma, sita]);
    renderWithAuth(routes, { at: '/admin/users' });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Sita Gurung/ }));
    await user.click(screen.getByRole('button', { name: 'Suspend account' }));
    expect(api.patch).not.toHaveBeenCalled();
    expect(screen.getByText(/profile and listings will be hidden/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Suspend Sita' }));
    expect(api.patch).toHaveBeenCalledWith('/admin/users/u2/suspension', { suspended: true });
    expect(await screen.findByRole('button', { name: 'Reactivate account' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Suspended · 1' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reactivate account' }));
    expect(api.patch).toHaveBeenLastCalledWith('/admin/users/u2/suspension', { suspended: false });
    expect(await screen.findByRole('button', { name: 'Suspend account' })).toBeInTheDocument();
  });

  it('does nothing when the confirmation is cancelled', async () => {
    serverHas([emma]);
    renderWithAuth(routes, { at: '/admin/users' });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Emma Clarke/ }));
    await user.click(screen.getByRole('button', { name: 'Suspend account' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('offers no way to suspend yourself or another admin', async () => {
    serverHas([anil, maya]);
    renderWithAuth(routes, { at: '/admin/users' });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Anil Shrestha/ }));
    expect(screen.getByText(/This is your account/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Maya Rai/ }));
    expect(screen.getByText('Admins can’t be suspended.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Suspend account' })).not.toBeInTheDocument();
  });

  it('moves between pages', async () => {
    serverHas([emma], { pages: 2, total: 21 });
    renderWithAuth(routes, { at: '/admin/users' });
    const user = userEvent.setup();
    expect(await screen.findByRole('button', { name: 'Previous' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(api.get).toHaveBeenLastCalledWith('/admin/users', { params: { page: 2 } });
  });
});
