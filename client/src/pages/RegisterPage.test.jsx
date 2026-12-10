import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import ProtectedRoute from '../auth/ProtectedRoute.jsx';
import RegisterPage from './RegisterPage.jsx';
import TwoStepPage from './TwoStepPage.jsx';
import HostDashboardPage from './HostDashboardPage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const routes = [
  { path: '/register', element: <RegisterPage /> },
  { path: '/verify', element: <TwoStepPage /> },
  { path: '/account', element: <p>Traveller home</p> },
  { path: '/host/security', element: <p>Turn on two-step</p> },
  {
    path: '/host',
    element: (
      <ProtectedRoute roles={['host', 'guide']}>
        <HostDashboardPage />
      </ProtectedRoute>
    ),
  },
];

const signupChallenge = {
  purpose: 'signup',
  method: 'email',
  email: 'm••••@example.com',
  name: 'Maya',
  codeMinutes: 10,
  resendInSeconds: 30,
  canTrustDevice: false,
};

async function fillForm(user, overrides = {}) {
  const values = {
    name: 'Maya',
    email: 'maya@example.com',
    password: 'correct-horse-1',
    country: 'Australia',
    ...overrides,
  };
  if (!('confirmPassword' in overrides)) values.confirmPassword = values.password;
  if (values.name) await user.type(screen.getByLabelText(/Full name/), values.name);
  if (values.email) await user.type(screen.getByLabelText(/Email/), values.email);
  if (values.password) await user.type(screen.getByLabelText(/^Password/), values.password);
  if (values.confirmPassword)
    await user.type(screen.getByLabelText(/Confirm password/), values.confirmPassword);
  if (values.country) await user.type(screen.getByLabelText(/Country/), values.country);
}

async function enterCode(user, code = '519073') {
  await user.click(await screen.findByLabelText('Digit 1 of 6'));
  await user.paste(code);
}

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockRejectedValue({ response: { status: 401 } });
  });

  it('creates a traveller account, confirms the email with a code and goes home', async () => {
    const user = userEvent.setup();
    api.post
      .mockResolvedValueOnce({ data: { twoStep: signupChallenge } })
      .mockResolvedValueOnce({ data: { user: { id: '1', name: 'Maya', role: 'traveller' } } });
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
    expect(
      await screen.findByRole('heading', { name: 'Confirm it’s you, Maya' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Trust this device/)).not.toBeInTheDocument();

    await enterCode(user);
    await user.click(screen.getByRole('button', { name: 'Confirm email' }));
    expect(api.post).toHaveBeenLastCalledWith('/auth/two-step/verify', {
      code: '519073',
      method: 'email',
      trustDevice: false,
    });
    expect(await screen.findByText('Traveller home')).toBeInTheDocument();
  });

  it('shows a short password error beside the field without calling the API', async () => {
    const user = userEvent.setup();
    renderWithAuth(routes, { at: '/register' });

    await fillForm(user, { password: 'short' });
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByLabelText(/^Password/)).toHaveAccessibleDescription(
      expect.stringContaining('Password must be at least 8 characters'),
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it('asks for a number in the password, without calling the API', async () => {
    const user = userEvent.setup();
    renderWithAuth(routes, { at: '/register' });

    expect(screen.getByLabelText(/^Password/)).toHaveAccessibleDescription(
      expect.stringContaining('At least 8 characters, with a number.'),
    );
    await fillForm(user, { password: 'no-numbers-here', confirmPassword: 'no-numbers-here' });
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByLabelText(/^Password/)).toHaveAccessibleDescription(
      expect.stringContaining('Include at least one number'),
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it('asks again when the two passwords do not match, without calling the API', async () => {
    const user = userEvent.setup();
    renderWithAuth(routes, { at: '/register' });

    await fillForm(user, { confirmPassword: 'correct-horse-2' });
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByLabelText(/Confirm password/)).toHaveAccessibleDescription(
      expect.stringContaining('Passwords do not match'),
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

  it('starts on the host option when opened from "Become a host"', () => {
    renderWithAuth(routes, { at: '/register?role=host' });
    expect(screen.getByRole('radio', { name: /I want to host/ })).toBeChecked();
    expect(
      screen.getByRole('button', { name: 'Create account and get verified' }),
    ).toBeInTheDocument();
  });

  it.each([
    [/I want to host/, 'host'],
    [/I’m a trekking guide/, 'guide'],
  ])('a new %s confirms the email, then must turn on two-step', async (label, role) => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { twoStep: signupChallenge } }).mockResolvedValueOnce({
      data: {
        user: {
          id: '2',
          name: 'Asha',
          role,
          verificationStatus: 'none',
          twoStep: { enabled: false, method: null, required: true },
        },
      },
    });
    renderWithAuth(routes, { at: '/register' });

    await user.click(screen.getByRole('radio', { name: label }));
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create account and get verified' }));
    expect(api.post).toHaveBeenCalledWith('/auth/register', expect.objectContaining({ role }));

    await enterCode(user);
    await user.click(screen.getByRole('button', { name: 'Confirm email' }));
    expect(await screen.findByText('Turn on two-step')).toBeInTheDocument();
  });
});
