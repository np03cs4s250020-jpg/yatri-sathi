import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import api from '../../lib/api.js';
import AuthProvider from '../../auth/AuthProvider.jsx';
import ProtectedRoute from '../../auth/ProtectedRoute.jsx';
import Layout from './Layout.jsx';

vi.mock('../../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

function BackButton() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(-1)}>
      Browser back
    </button>
  );
}

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/account']}>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<BackButton />} />
            <Route path="/login" element={<p>Login page</p>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/account" element={<p>Private trips</p>} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Log out', () => {
  beforeEach(() => vi.clearAllMocks());

  it('clears the session and Back no longer shows private data', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValueOnce({ data: { user: { id: '1', name: 'Maya', role: 'traveller' } } });
    api.post.mockResolvedValueOnce({ status: 204 });
    renderApp();

    expect(await screen.findByText('Private trips')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(api.post).toHaveBeenCalledWith('/auth/logout');
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByText('Private trips')).not.toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Browser back' }));
    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Private trips')).not.toBeInTheDocument();
  });

  it('still signs out locally if the server cannot be reached', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValueOnce({ data: { user: { id: '1', name: 'Maya', role: 'traveller' } } });
    api.post.mockRejectedValueOnce(new Error('Network Error'));
    renderApp();

    await user.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });
});
