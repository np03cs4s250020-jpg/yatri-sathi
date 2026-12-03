import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import api from '../lib/api.js';
import AuthProvider from '../auth/AuthProvider.jsx';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import LoginPage from './LoginPage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const routes = [
  { path: '/login', element: <LoginPage /> },
  { path: '/account', element: <p>Traveller home</p> },
  { path: '/host', element: <p>Host dashboard</p> },
  { path: '/admin', element: <p>Admin dashboard</p> },
];

async function logIn(user) {
  await user.type(screen.getByLabelText(/Email/), 'maya@example.com');
  await user.type(screen.getByLabelText(/Password/), 'correct-horse-1');
  await user.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('LoginPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ['traveller', 'Traveller home'],
    ['host', 'Host dashboard'],
    ['guide', 'Host dashboard'],
    ['admin', 'Admin dashboard'],
  ])('sends a %s to their home page', async (role, page) => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { user: { id: '1', name: 'Maya', role } } });
    renderWithAuth(routes, { at: '/login' });

    await logIn(user);

    expect(api.post).toHaveBeenCalledWith('/auth/login', {
      email: 'maya@example.com',
      password: 'correct-horse-1',
    });
    expect(await screen.findByText(page)).toBeInTheDocument();
  });

  it('returns to the page that asked for login', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
      data: { user: { id: '1', name: 'Maya', role: 'traveller' } },
    });
    render(
      <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: '/bookings/42' } }]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/bookings/42" element={<p>Booking 42</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Please log in to continue.')).toBeInTheDocument();
    await logIn(user);
    expect(await screen.findByText('Booking 42')).toBeInTheDocument();
  });

  it('shows the server message for wrong details and clears the password', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValueOnce({
      response: { status: 401, data: { error: 'Invalid email or password' } },
    });
    renderWithAuth(routes, { at: '/login' });

    await logIn(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.getByLabelText(/Password/)).toHaveValue('');
  });
});
