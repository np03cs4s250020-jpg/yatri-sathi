import { screen } from '@testing-library/react';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import AdminDashboardPage from './AdminDashboardPage.jsx';
import AdminQueuePage from './AdminQueuePage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const routes = [
  { path: '/admin', element: <AdminDashboardPage /> },
  { path: '/admin/listings', element: <AdminQueuePage queue="pendingListings" /> },
];
const none = {
  users: { traveller: 0, host: 0, guide: 0, admin: 1 },
  pendingVerification: 0,
  overdueVerification: 0,
  pendingListings: 0,
  openDisputes: 0,
  openReports: 0,
};
const serverHas = (summary) =>
  api.get.mockImplementation(async (url) => ({
    data: url === '/auth/me' ? { user: { id: 'a', name: 'Anil', role: 'admin' } } : summary,
  }));

describe('admin overview (US-026)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('shows each count and links it to its queue', async () => {
    serverHas({
      ...none,
      pendingVerification: 7,
      overdueVerification: 2,
      pendingListings: 4,
      openDisputes: 1,
      openReports: 3,
    });
    renderWithAuth(routes, { at: '/admin' });
    await screen.findByRole('link', { name: /Waiting for verification/ });
    for (const [name, text, href] of [
      [/Waiting for verification/, /7.*2 older than 2 days/, '/admin/verification'],
      [/Listings to review/, /4/, '/admin/listings'],
      [/Open disputes/, /1/, '/admin/disputes'],
      [/Open reports/, /3/, '/admin/reports'],
    ]) {
      const link = screen.getByRole('link', { name });
      expect(link).toHaveTextContent(text);
      expect(link).toHaveAttribute('href', href);
    }
  });

  it('shows 0 and "Nothing to review" on every card when nothing is waiting', async () => {
    serverHas(none);
    renderWithAuth(routes, { at: '/admin' });
    expect(await screen.findAllByText('Nothing to review')).toHaveLength(4);
    for (const name of [/verification/, /Listings/, /disputes/, /reports/]) {
      expect(screen.getByRole('link', { name })).toHaveTextContent('0');
    }
  });

  it('a queue page says how much is waiting', async () => {
    serverHas({ ...none, pendingListings: 1 });
    renderWithAuth(routes, { at: '/admin/listings' });
    expect(await screen.findByText('1 listing is waiting for review.')).toBeInTheDocument();
  });
});
