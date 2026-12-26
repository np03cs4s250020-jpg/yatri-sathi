import { screen } from '@testing-library/react';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import AdminDashboardPage from '../pages/AdminDashboardPage.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const routes = [
  { path: '/account', element: <p>Traveller home</p> },
  { path: '/host', element: <p>Host dashboard</p> },
  {
    path: '/admin',
    element: (
      <ProtectedRoute roles={['admin']}>
        <AdminDashboardPage />
      </ProtectedRoute>
    ),
  },
];

function signedInAs(role) {
  api.get.mockImplementation((url) =>
    url === '/auth/me'
      ? Promise.resolve({
          data: {
            user: {
              id: '1',
              name: 'Test',
              role,
              twoStep: {
                enabled: role !== 'traveller',
                method: 'email',
                required: role !== 'traveller',
              },
            },
          },
        })
      : Promise.resolve({
          data: {
            users: { traveller: 3, host: 2, guide: 1, admin: 1 },
            pendingVerification: 2,
            overdueVerification: 1,
            pendingListings: 0,
            openDisputes: 0,
            openReports: 0,
          },
        }),
  );
}

describe('role-based pages', () => {
  beforeEach(() => vi.resetAllMocks());

  it.each([
    ['traveller', '/account'],
    ['host', '/host'],
    ['guide', '/host'],
  ])('a %s sees "no access" on the admin page and a link home', async (role, home) => {
    signedInAs(role);
    renderWithAuth(routes, { at: '/admin' });

    expect(
      await screen.findByRole('heading', { name: "You don't have access to this page" }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to my home page' })).toHaveAttribute('href', home);
    expect(api.get).not.toHaveBeenCalledWith('/admin/summary');
  });

  it('an admin sees the dashboard with user counts', async () => {
    signedInAs('admin');
    renderWithAuth(routes, { at: '/admin' });

    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(await screen.findByText('Cultural hosts')).toBeInTheDocument();
    expect(screen.getByText('Everyone').nextSibling).toHaveTextContent('7');
    expect(screen.getByRole('link', { name: /Waiting for verification/ })).toHaveTextContent('2');
  });
});
