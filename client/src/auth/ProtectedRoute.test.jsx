import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import { useAuth } from './useAuth.js';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

function Private() {
  const { user } = useAuth();
  return <p>Private page for {user.name}</p>;
}

const routes = [
  { path: '/login', element: <LoginPage /> },
  {
    path: '/account/trips',
    element: (
      <ProtectedRoute>
        <Private />
      </ProtectedRoute>
    ),
  },
];

describe('ProtectedRoute and session restore', () => {
  beforeEach(() => vi.clearAllMocks());

  it('restores the session on reload from GET /api/auth/me', async () => {
    api.get.mockResolvedValueOnce({ data: { user: { id: '1', name: 'Maya', role: 'traveller' } } });
    renderWithAuth(routes, { at: '/account/trips' });

    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(await screen.findByText('Private page for Maya')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/auth/me');
  });

  it('sends a signed-out visitor to login, then back to the page they wanted', async () => {
    const user = userEvent.setup();
    api.get.mockRejectedValueOnce({ response: { status: 401 } });
    api.post.mockResolvedValueOnce({
      data: { user: { id: '1', name: 'Maya', role: 'traveller' } },
    });
    renderWithAuth(routes, { at: '/account/trips' });

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.queryByText(/Private page/)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/Email/), 'maya@example.com');
    await user.type(screen.getByLabelText(/Password/), 'correct-horse-1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Private page for Maya')).toBeInTheDocument();
  });
});
