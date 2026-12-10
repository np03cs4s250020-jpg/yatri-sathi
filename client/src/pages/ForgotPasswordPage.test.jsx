import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import ForgotPasswordPage from './ForgotPasswordPage.jsx';
import LoginPage from './LoginPage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const routes = [
  { path: '/login', element: <LoginPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
];
const SENT = {
  data: { message: 'If there’s an account for this email, a reset link is on its way.' },
};

describe('forgot password (US-018)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.get.mockRejectedValue({ response: { status: 401 } }); // signed out
  });

  it('is linked from sign-in and keeps the typed email', async () => {
    renderWithAuth(routes, { at: '/login' });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Email/), 'emma@example.com');
    await user.click(screen.getByRole('link', { name: 'Forgot it?' }));

    expect(await screen.findByRole('heading', { name: 'Reset your password' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Email/)).toHaveValue('emma@example.com');
  });

  it('sends the link and shows "Check your inbox"', async () => {
    api.post.mockResolvedValueOnce(SENT);
    renderWithAuth(routes, { at: '/forgot-password' });
    const user = userEvent.setup();

    await user.type(screen.getByLabelText(/Email/), ' emma@example.com ');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(api.post).toHaveBeenCalledWith('/auth/forgot-password', { email: 'emma@example.com' });
    expect(await screen.findByRole('heading', { name: 'Check your inbox' })).toBeInTheDocument();
    expect(screen.getByText('emma@example.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send again in 30s/ })).toBeDisabled();
  });

  it('checks the email before sending', async () => {
    renderWithAuth(routes, { at: '/forgot-password' });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Email/), 'emma');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
  });

  it('"Send again" works after 30 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      api.post.mockResolvedValue(SENT);
      renderWithAuth(routes, { at: '/forgot-password' });
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      await user.type(screen.getByLabelText(/Email/), 'emma@example.com');
      await user.click(screen.getByRole('button', { name: 'Send reset link' }));
      await screen.findByRole('heading', { name: 'Check your inbox' });

      for (let i = 0; i < 30; i += 1) {
        await act(async () => {
          vi.advanceTimersByTime(1000);
        });
      }
      await user.click(screen.getByRole('button', { name: 'Send again' }));
      expect(api.post).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('"Use a different email" goes back to the form', async () => {
    api.post.mockResolvedValueOnce(SENT);
    renderWithAuth(routes, { at: '/forgot-password' });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Email/), 'emma@example.com');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));
    await user.click(await screen.findByRole('button', { name: 'Use a different email' }));

    expect(screen.getByRole('heading', { name: 'Reset your password' })).toBeInTheDocument();
  });
});
