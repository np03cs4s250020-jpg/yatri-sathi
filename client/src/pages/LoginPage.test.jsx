import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import api from '../lib/api.js';
import AuthProvider from '../auth/AuthProvider.jsx';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import LoginPage from './LoginPage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

function CodePage() {
  const { state } = useLocation();
  return <p>Code page for {state.twoStep.email}</p>;
}

const routes = [
  { path: '/login', element: <LoginPage /> },
  { path: '/verify', element: <CodePage /> },
  { path: '/account', element: <p>Traveller home</p> },
  { path: '/host', element: <p>Host dashboard</p> },
  { path: '/admin', element: <p>Admin dashboard</p> },
];

async function logIn(user) {
  await user.type(screen.getByLabelText(/Email/), 'maya@example.com');
  await user.type(screen.getByLabelText(/Password/), 'correct-horse-1');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('LoginPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ['traveller', 'Traveller home'],
    ['host', 'Host dashboard'],
    ['guide', 'Host dashboard'],
    ['admin', 'Admin dashboard'],
  ])('sends a %s to their home page when no code is needed', async (role, page) => {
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

  it('goes to the code page when two-step sign-in is needed', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
      data: { twoStep: { purpose: 'login', method: 'email', email: 'm••••@example.com' } },
    });
    renderWithAuth(routes, { at: '/login' });

    await logIn(user);
    expect(await screen.findByText('Code page for m••••@example.com')).toBeInTheDocument();
  });

  it('returns to the page that asked for sign-in', async () => {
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

    expect(screen.getByText('Please sign in to continue.')).toBeInTheDocument();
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
