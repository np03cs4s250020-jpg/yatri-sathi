import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import RegisterPage from './RegisterPage.jsx';
import HostDashboardPage from './HostDashboardPage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const routes = [
  { path: '/register', element: <RegisterPage /> },
  { path: '/account', element: <p>Traveller home</p> },
  { path: '/host', element: <HostDashboardPage /> },
];

async function fillForm(user, overrides = {}) {
  const values = {
    name: 'Maya',
    email: 'maya@example.com',
    password: 'correct-horse-1',
    country: 'Australia',
    ...overrides,
  };
  if (values.name) await user.type(screen.getByLabelText(/Full name/), values.name);
  if (values.email) await user.type(screen.getByLabelText(/Email/), values.email);
  if (values.password) await user.type(screen.getByLabelText(/Password/), values.password);
  if (values.country) await user.type(screen.getByLabelText(/Country/), values.country);
}

describe('RegisterPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates a traveller account and goes to the traveller home', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
      data: { user: { id: '1', name: 'Maya', role: 'traveller' } },
    });
    renderWithAuth(routes, { at: '/register' });

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(api.post).toHaveBeenCalledWith('/auth/register', {
      name: 'Maya',
      email: 'maya@example.com',
      password: 'correct-horse-1',
      country: 'Australia',
      role: 'traveller',
    });
    expect(await screen.findByText('Traveller home')).toBeInTheDocument();
  });

  it('shows a short password error beside the field without calling the API', async () => {
    const user = userEvent.setup();
    renderWithAuth(routes, { at: '/register' });

    await fillForm(user, { password: 'short' });
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByLabelText(/Password/)).toHaveAccessibleDescription(
      expect.stringContaining('Password must be at least 8 characters'),
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows the server message beside the email field when the email is taken', async () => {
    const user = userEvent.setup();
    const message = 'An account with this email already exists';
    api.post.mockRejectedValueOnce({
      response: { status: 409, data: { error: message, fields: { email: message } } },
    });
    renderWithAuth(routes, { at: '/register' });

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email/)).toHaveAttribute('aria-invalid', 'true');
  });

  it.each([
    ['Cultural host', 'host'],
    ['Trekking guide', 'guide'],
  ])(
    'signs up as a %s and lands on the dashboard with a prompt to get verified',
    async (label, role) => {
      const user = userEvent.setup();
      api.post.mockResolvedValueOnce({
        data: { user: { id: '2', name: 'Asha', role, verificationStatus: 'none' } },
      });
      renderWithAuth(routes, { at: '/register' });

      await user.click(screen.getByRole('radio', { name: new RegExp(label) }));
      await fillForm(user);
      await user.click(screen.getByRole('button', { name: 'Create account' }));

      expect(api.post).toHaveBeenCalledWith('/auth/register', expect.objectContaining({ role }));
      expect(await screen.findByRole('heading', { name: 'Verification' })).toBeInTheDocument();
      expect(screen.getByText('Not verified')).toBeInTheDocument();
      expect(screen.getByText(/Get verified so travellers can book with you/)).toBeInTheDocument();
    },
  );
});
