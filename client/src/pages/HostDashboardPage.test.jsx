import { screen } from '@testing-library/react';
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

function signedInAs(user) {
  api.get.mockResolvedValueOnce({ data: { user } });
}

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
