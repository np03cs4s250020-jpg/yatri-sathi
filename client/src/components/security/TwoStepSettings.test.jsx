import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../../lib/api.js';
import { renderWithAuth } from '../../test/renderWithAuth.jsx';
import TwoStepSettings from './TwoStepSettings.jsx';

vi.mock('../../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const traveller = { id: '1', name: 'Maya', role: 'traveller' };
const off = { enabled: false, method: null, required: false, backupCodesLeft: 0 };
const on = { enabled: true, method: 'totp', required: false, backupCodesLeft: 10 };
const codes = [
  'K7QM-2XRP',
  'A2B3-C4D5',
  'E6F7-G8H9',
  'J2K3-M4N5',
  'P6Q7-R8S9',
  'T2U3-V4W5',
  'X6Y7-Z8A9',
  'B2C3-D4E5',
  'F6G7-H8J9',
  'K2M3-N4P5',
];

function serve(status) {
  api.get.mockImplementation((url) =>
    url === '/auth/me'
      ? Promise.resolve({ data: { user: traveller } })
      : Promise.resolve({ data: { twoStep: status } }),
  );
}

function renderSettings() {
  return renderWithAuth([{ path: '/', element: <TwoStepSettings /> }], { at: '/' });
}

describe('TwoStepSettings', () => {
  beforeEach(() => vi.resetAllMocks());

  it('turns on the authenticator app with a QR code and shows backup codes once', async () => {
    const user = userEvent.setup();
    serve(off);
    api.post
      .mockResolvedValueOnce({
        data: {
          method: 'totp',
          secret: 'JBSW Y3DP EHPK 3PXP',
          qrSvg: '<svg></svg>',
          otpauthUrl: 'otpauth://x',
        },
      })
      .mockResolvedValueOnce({ data: { twoStep: on, backupCodes: codes, user: traveller } });
    renderSettings();

    expect(await screen.findByText('Off')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Authenticator app/ }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(api.post).toHaveBeenCalledWith('/auth/two-step/setup', { method: 'totp' });

    expect(
      await screen.findByRole('img', { name: 'QR code for your authenticator app' }),
    ).toBeInTheDocument();
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Digit 1 of 6'));
    await user.paste('123456');
    serve(on);
    await user.click(screen.getByRole('button', { name: 'Turn on' }));
    expect(api.post).toHaveBeenLastCalledWith('/auth/two-step/setup/confirm', {
      method: 'totp',
      code: '123456',
    });

    const list = await screen.findByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(10);
    await user.click(screen.getByRole('button', { name: 'I’ve saved them' }));
    expect(screen.queryByText('K7QM-2XRP')).not.toBeInTheDocument();
    expect(await screen.findByText('On · Authenticator app')).toBeInTheDocument();
  });

  it('turns two-step off only after the password', async () => {
    const user = userEvent.setup();
    serve(on);
    api.post.mockResolvedValueOnce({ data: { twoStep: off, user: traveller } });
    renderSettings();

    await user.click(await screen.findByRole('button', { name: 'Turn off' }));
    await user.type(screen.getByLabelText('Your password'), 'correct-horse-1');
    serve(off);
    await user.click(screen.getByRole('button', { name: 'Turn off two-step sign-in' }));
    expect(api.post).toHaveBeenCalledWith('/auth/two-step/disable', {
      password: 'correct-horse-1',
    });
    expect(await screen.findByText('Two-step sign-in is off.')).toBeInTheDocument();
  });

  it('never offers to turn it off for hosts, guides and admins', async () => {
    serve({ ...on, required: true });
    renderSettings();
    expect(await screen.findByText(/always use two-step sign-in/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Turn off' })).not.toBeInTheDocument();
  });
});
