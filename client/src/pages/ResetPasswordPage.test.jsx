import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import ResetPasswordPage from './ResetPasswordPage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const TOKEN = 'Abc123_-'.repeat(6);
const routes = [
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/account', element: <h1>Traveller home</h1> },
  { path: '/verify', element: <h1>Enter your code</h1> },
  { path: '/forgot-password', element: <h1>Reset your password</h1> },
];

function openLink(hash = `#token=${TOKEN}`) {
  window.history.replaceState(null, '', `/reset-password${hash}`);
  return renderWithAuth(routes, { at: '/reset-password' });
}

const INVALID = {
  response: {
    status: 400,
    data: { error: 'This link has expired or was already used.', code: 'RESET_INVALID' },
  },
};

async function fill(user, password = 'new-trail-2027', again = password) {
  await user.type(await screen.findByLabelText(/New password/), password);
  await user.type(screen.getByLabelText(/Type it again/), again);
  await user.click(screen.getByRole('button', { name: 'Save and sign in' }));
}

describe('choose a new password (US-018)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.get.mockRejectedValue({ response: { status: 401 } }); // signed out
  });

  it('checks the link, then shows who it is for and hides the token', async () => {
    api.post.mockResolvedValueOnce({ data: { email: 'emma@example.com' } });
    openLink();

    expect(await screen.findByText('For emma@example.com')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/reset-password/check', { token: TOKEN });
    expect(window.location.hash).toBe('');
  });

  it('saves the password and signs in', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { email: 'emma@example.com' } }).mockResolvedValueOnce({
      data: { user: { id: '1', name: 'Emma', role: 'traveller', twoStep: {} } },
    });
    openLink();
    await fill(user);

    expect(api.post).toHaveBeenLastCalledWith('/auth/reset-password', {
      token: TOKEN,
      password: 'new-trail-2027',
    });
    expect(await screen.findByRole('heading', { name: 'Traveller home' })).toBeInTheDocument();
  });

  it('goes to the code page when the account uses two-step sign-in', async () => {
    const user = userEvent.setup();
    api.post
      .mockResolvedValueOnce({ data: { email: 'sita@example.com' } })
      .mockResolvedValueOnce({ data: { twoStep: { purpose: 'login', method: 'totp' } } });
    openLink();
    await fill(user);

    expect(await screen.findByRole('heading', { name: 'Enter your code' })).toBeInTheDocument();
  });

  it('shows the rules as they are met', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { email: 'emma@example.com' } });
    openLink();
    await user.type(await screen.findByLabelText(/New password/), 'abcdefgh');

    expect(screen.getByText('At least 8 characters').closest('li')).toHaveClass('text-success');
    expect(screen.getByText('Includes a number').closest('li')).toHaveClass('text-slate');
    expect(screen.getByText('Password strength: Weak')).toBeInTheDocument();
  });

  it.each([
    [
      'without a number',
      'no-numbers-here',
      'no-numbers-here',
      'Your password needs: includes a number',
    ],
    ['that does not match', 'new-trail-2027', 'new-trail-2028', 'Passwords do not match'],
  ])('stops a password %s', async (_, password, again, message) => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { email: 'emma@example.com' } });
    openLink();
    await fill(user, password, again);

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it('shows the server’s message beside the field', async () => {
    const user = userEvent.setup();
    const message = 'That’s your current password. Choose a new one.';
    api.post.mockResolvedValueOnce({ data: { email: 'emma@example.com' } }).mockRejectedValueOnce({
      response: { status: 400, data: { error: message, fields: { password: message } } },
    });
    openLink();
    await fill(user);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText(/New password/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('says an expired or used link is invalid and offers a new one', async () => {
    api.post.mockRejectedValueOnce(INVALID);
    openLink();

    expect(
      await screen.findByRole('heading', { name: 'This link doesn’t work any more' }),
    ).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('link', { name: 'Send a new link' }));
    expect(await screen.findByRole('heading', { name: 'Reset your password' })).toBeInTheDocument();
  });

  it('treats a link without a token as invalid', async () => {
    openLink('');
    expect(
      await screen.findByRole('heading', { name: 'This link doesn’t work any more' }),
    ).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('a link used up while the page was open shows the invalid screen', async () => {
    const user = userEvent.setup();
    api.post
      .mockResolvedValueOnce({ data: { email: 'emma@example.com' } })
      .mockRejectedValueOnce(INVALID);
    openLink();
    await fill(user);

    expect(
      await screen.findByRole('heading', { name: 'This link doesn’t work any more' }),
    ).toBeInTheDocument();
  });
});
