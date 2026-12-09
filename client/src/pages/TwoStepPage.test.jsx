import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import api from '../lib/api.js';
import AuthProvider from '../auth/AuthProvider.jsx';
import TwoStepPage from './TwoStepPage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const loginChallenge = {
  purpose: 'login',
  method: 'email',
  email: 'm••••@example.com',
  name: 'Maya',
  codeMinutes: 10,
  resendInSeconds: 30,
  canTrustDevice: true,
  canUseApp: true,
  canUseBackupCode: true,
};

function renderPage(state = { twoStep: loginChallenge }) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/verify', state }]}>
      <AuthProvider>
        <Routes>
          <Route path="/verify" element={<TwoStepPage />} />
          <Route path="/login" element={<p>Sign-in page</p>} />
          <Route path="/account" element={<p>Traveller home</p>} />
          <Route path="/admin" element={<p>Admin overview</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

async function enterCode(user, code) {
  await user.click(screen.getByLabelText('Digit 1 of 6'));
  await user.paste(code);
}

describe('TwoStepPage (sign-in)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.get.mockRejectedValue({ response: { status: 401 } }); // no session yet
  });

  it('signs in with the emailed code and can trust the device', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
      data: { user: { id: '1', name: 'Maya', role: 'traveller' } },
    });
    renderPage();

    expect(screen.getByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(screen.getByText('m••••@example.com')).toBeInTheDocument();
    expect(screen.getByText(/Resend code in 0:(30|29)/)).toBeInTheDocument();

    await enterCode(user, '482913');
    await user.click(screen.getByRole('checkbox', { name: 'Trust this device for 30 days' }));
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }));

    expect(api.post).toHaveBeenCalledWith('/auth/two-step/verify', {
      code: '482913',
      method: 'email',
      trustDevice: true,
    });
    expect(await screen.findByText('Traveller home')).toBeInTheDocument();
  });

  it('asks for all six digits before calling the API', async () => {
    const user = userEvent.setup();
    renderPage();
    await enterCode(user, '482');
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter all 6 digits.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows how many tries are left and clears the boxes', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValueOnce({
      response: { status: 400, data: { error: 'That code doesn’t match. 2 tries left.' } },
    });
    renderPage();
    await enterCode(user, '111111');
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That code doesn’t match. 2 tries left.',
    );
    expect(screen.getByLabelText('Digit 1 of 6')).toHaveValue('');
    expect(screen.getByLabelText('Digit 1 of 6')).toHaveAttribute('aria-invalid', 'true');
  });

  it('offers a new code straight away when the code has expired', async () => {
    const user = userEvent.setup();
    api.post
      .mockRejectedValueOnce({
        response: { status: 410, data: { error: 'That code has expired. Ask for a new one.' } },
      })
      .mockResolvedValueOnce({ data: { twoStep: { ...loginChallenge, resendInSeconds: 30 } } });
    renderPage();
    await enterCode(user, '111111');
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }));
    expect(
      await screen.findByText('That code has expired. Ask for a new one.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Send a new code' }));
    expect(api.post).toHaveBeenLastCalledWith('/auth/two-step/resend');
    expect(await screen.findByText('We sent a new code to m••••@example.com.')).toBeInTheDocument();
  });

  it('switches to the authenticator app and to a backup code', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { user: { id: '9', name: 'Anil', role: 'admin' } } });
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Use an authenticator app' }));
    expect(
      screen.getByRole('heading', { name: 'Open your authenticator app' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Use a backup code' }));
    expect(screen.getByRole('heading', { name: 'Use a backup code' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Backup code'), 'K7QM-2XRP');
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }));

    expect(api.post).toHaveBeenCalledWith('/auth/two-step/verify', {
      code: 'K7QM-2XRP',
      method: 'backup',
      trustDevice: false,
    });
    expect(await screen.findByText('Admin overview')).toBeInTheDocument();
  });

  it('after a reload, reads the pending sign-in from the server', async () => {
    api.get.mockImplementation((url) =>
      url === '/auth/two-step/challenge'
        ? Promise.resolve({ data: { twoStep: { ...loginChallenge, method: 'totp' } } })
        : Promise.reject({ response: { status: 401 } }),
    );
    renderPage(null);
    expect(
      await screen.findByRole('heading', { name: 'Open your authenticator app' }),
    ).toBeInTheDocument();
  });

  it('goes back to sign-in when the sign-in has timed out', async () => {
    renderPage(null);
    expect(await screen.findByText('Sign-in page')).toBeInTheDocument();
  });
});
