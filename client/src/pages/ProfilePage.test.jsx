import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import ProtectedRoute from '../auth/ProtectedRoute.jsx';
import ProfilePage from './ProfilePage.jsx';

vi.mock('../lib/api.js', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const traveller = {
  id: '1',
  name: 'Emma Clarke',
  email: 'emma@example.com',
  role: 'traveller',
  country: 'United Kingdom',
  languages: ['English'],
  bio: '',
  createdAt: '2026-10-05T10:00:00.000Z',
  twoStep: { enabled: false, method: null, required: false },
};
const host = {
  ...traveller,
  id: '2',
  name: 'Sita Gurung',
  email: 'sita@example.com',
  role: 'host',
  country: 'Nepal',
  twoStep: { enabled: true, method: 'email', required: true },
};
const guide = { ...host, id: '3', name: 'Dawa Sherpa', role: 'guide', regions: ['Everest'] };

const routes = [
  {
    path: '/account/profile',
    element: (
      <ProtectedRoute roles={['traveller']}>
        <ProfilePage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/host/profile',
    element: (
      <ProtectedRoute roles={['host', 'guide']}>
        <ProfilePage inShell />
      </ProtectedRoute>
    ),
  },
];

function signedInAs(user) {
  api.get.mockResolvedValueOnce({ data: { user } });
}

describe('traveller profile (US-014)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('shows the saved details and no host fields', async () => {
    signedInAs(traveller);
    renderWithAuth(routes, { at: '/account/profile' });

    expect(await screen.findByLabelText(/Full name/)).toHaveValue('Emma Clarke');
    expect(screen.getByText('Traveller · joined Oct 2026 · United Kingdom')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Languages you speak')).toHaveValue('English');
    expect(screen.queryByLabelText('Area')).not.toBeInTheDocument();
  });

  it('saves changes and shows a confirmation', async () => {
    signedInAs(traveller);
    const saved = {
      ...traveller,
      languages: ['English', 'some French'],
      bio: 'Teacher from Leeds.',
    };
    api.patch.mockResolvedValueOnce({ data: { user: saved } });
    renderWithAuth(routes, { at: '/account/profile' });
    const user = userEvent.setup();

    const languages = await screen.findByLabelText('Languages you speak');
    await user.clear(languages);
    await user.type(languages, 'English, some French, ');
    await user.type(screen.getByLabelText('A line for hosts'), 'Teacher from Leeds.');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(api.patch).toHaveBeenCalledWith('/users/me', {
      name: 'Emma Clarke',
      country: 'United Kingdom',
      languages: ['English', 'some French'],
      bio: 'Teacher from Leeds.',
    });
    expect(await screen.findByText('Your profile is saved.')).toBeInTheDocument();
    expect(screen.getByLabelText('Languages you speak')).toHaveValue('English, some French');
  });

  it('stops a bio over 500 characters before sending it', async () => {
    signedInAs(traveller);
    renderWithAuth(routes, { at: '/account/profile' });
    const user = userEvent.setup();

    const bio = await screen.findByLabelText('A line for hosts');
    await user.click(bio);
    await user.paste('a'.repeat(501));
    expect(screen.getByText('501 / 500')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(api.patch).not.toHaveBeenCalled();
    expect(screen.getByText('Keep your bio to 500 characters or fewer')).toBeInTheDocument();
  });

  it('requires a name', async () => {
    signedInAs(traveller);
    renderWithAuth(routes, { at: '/account/profile' });
    const user = userEvent.setup();

    await user.clear(await screen.findByLabelText(/Full name/));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(api.patch).not.toHaveBeenCalled();
    expect(screen.getByText('Please enter your name')).toBeInTheDocument();
  });

  it('shows the server’s message beside the field', async () => {
    signedInAs(traveller);
    api.patch.mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          error: 'Each language must be 40 characters or fewer',
          fields: { 'languages[0]': 'Each language must be 40 characters or fewer' },
        },
      },
    });
    renderWithAuth(routes, { at: '/account/profile' });
    const user = userEvent.setup();

    await screen.findByLabelText('Languages you speak');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    const field = screen.getByLabelText('Languages you speak');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByText('Each language must be 40 characters or fewer')).toHaveLength(2);
  });

  it('Cancel puts back the saved details', async () => {
    signedInAs(traveller);
    renderWithAuth(routes, { at: '/account/profile' });
    const user = userEvent.setup();

    const country = await screen.findByLabelText(/Country/);
    await user.clear(country);
    await user.type(country, 'France');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(country).toHaveValue('United Kingdom');
  });
});

describe('host and guide profile (US-015)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('a host saves area and years hosting, with no trekking regions', async () => {
    signedInAs(host);
    api.patch.mockResolvedValueOnce({
      data: { user: { ...host, area: 'Pokhara, Lakeside', experienceYears: 3 } },
    });
    renderWithAuth(routes, { at: '/host/profile' });
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { name: 'Your hosting' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Trekking regions' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Area'), 'Pokhara, Lakeside');
    await user.type(screen.getByLabelText('Years hosting'), '3');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(api.patch).toHaveBeenCalledWith(
      '/users/me/host-profile',
      expect.objectContaining({ area: 'Pokhara, Lakeside', experienceYears: 3 }),
    );
    expect(api.patch.mock.calls[0][1]).not.toHaveProperty('regions');
    expect(await screen.findByText('Your profile is saved.')).toBeInTheDocument();
  });

  it('a guide picks trekking regions', async () => {
    signedInAs(guide);
    api.patch.mockResolvedValueOnce({ data: { user: { ...guide, regions: ['Langtang'] } } });
    renderWithAuth(routes, { at: '/host/profile' });
    const user = userEvent.setup();

    const regions = await screen.findByRole('group', { name: 'Trekking regions' });
    const everest = within(regions).getByRole('button', { name: 'Everest' });
    expect(everest).toHaveAttribute('aria-pressed', 'true');
    await user.click(everest);
    await user.click(within(regions).getByRole('button', { name: 'Langtang' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(api.patch).toHaveBeenCalledWith(
      '/users/me/host-profile',
      expect.objectContaining({ regions: ['Langtang'], experienceYears: null }),
    );
  });

  it('rejects years that are not a whole number up to 60', async () => {
    signedInAs(guide);
    renderWithAuth(routes, { at: '/host/profile' });
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Years guiding'), '75');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(api.patch).not.toHaveBeenCalled();
    expect(
      screen.getByText('Years of experience must be a whole number from 0 to 60'),
    ).toBeInTheDocument();
  });

  it('a traveller cannot open the host profile editor', async () => {
    signedInAs(traveller);
    renderWithAuth(routes, { at: '/host/profile' });

    expect(
      await screen.findByRole('heading', { name: "You don't have access to this page" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Area')).not.toBeInTheDocument();
  });
});

describe('profile photo (US-017)', () => {
  beforeEach(() => vi.resetAllMocks());

  const jpg = () => new File(['pixels'], 'me.jpg', { type: 'image/jpeg' });
  const photoUrl = '/uploads/avatars/1/abc.webp';

  it('uploads a photo and shows it', async () => {
    signedInAs(traveller);
    api.put.mockResolvedValueOnce({ data: { user: { ...traveller, avatarUrl: photoUrl } } });
    const { container } = renderWithAuth(routes, { at: '/account/profile' });
    const user = userEvent.setup();

    expect(await screen.findByRole('button', { name: 'Add photo' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
    await user.upload(screen.getByTestId('photo-input'), jpg());

    expect(api.put).toHaveBeenCalledWith('/users/me/avatar', expect.any(FormData));
    const sent = api.put.mock.calls[0][1];
    expect(sent.get('photo').name).toBe('me.jpg');
    expect(await screen.findByText('Your new photo is saved.')).toBeInTheDocument();
    expect(container.querySelector(`img[src="${photoUrl}"]`)).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Change photo' })).toBeInTheDocument();
  });

  it('turns away a file that is not a JPG, PNG or WebP', async () => {
    signedInAs(traveller);
    renderWithAuth(routes, { at: '/account/profile' });
    const user = userEvent.setup({ applyAccept: false });

    await screen.findByRole('button', { name: 'Add photo' });
    await user.upload(
      screen.getByTestId('photo-input'),
      new File(['GIF89a'], 'cat.gif', { type: 'image/gif' }),
    );

    expect(api.put).not.toHaveBeenCalled();
    expect(screen.getByText('Upload a JPG, PNG or WebP photo')).toBeInTheDocument();
  });

  it('turns away a photo over 5 MB', async () => {
    signedInAs(traveller);
    renderWithAuth(routes, { at: '/account/profile' });
    const user = userEvent.setup();

    await screen.findByRole('button', { name: 'Add photo' });
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.jpg', { type: 'image/jpeg' });
    await user.upload(screen.getByTestId('photo-input'), big);

    expect(api.put).not.toHaveBeenCalled();
    expect(screen.getByText('Your photo must be 5 MB or smaller')).toBeInTheDocument();
  });

  it('shows the server’s message when the upload is refused', async () => {
    signedInAs(traveller);
    api.put.mockRejectedValueOnce({
      response: { status: 400, data: { error: 'Upload a JPG, PNG or WebP photo' } },
    });
    renderWithAuth(routes, { at: '/account/profile' });
    const user = userEvent.setup();

    await screen.findByRole('button', { name: 'Add photo' });
    await user.upload(screen.getByTestId('photo-input'), jpg());

    expect(await screen.findByText('Upload a JPG, PNG or WebP photo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add photo' })).toBeEnabled();
  });

  it('removes the photo', async () => {
    signedInAs({ ...traveller, avatarUrl: photoUrl });
    api.delete.mockResolvedValueOnce({ data: { user: traveller } });
    const { container } = renderWithAuth(routes, { at: '/account/profile' });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Remove' }));

    expect(api.delete).toHaveBeenCalledWith('/users/me/avatar');
    expect(await screen.findByText('Your photo is removed.')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add photo' })).toBeInTheDocument();
  });

  it('a host can add a photo too', async () => {
    signedInAs(host);
    renderWithAuth(routes, { at: '/host/profile' });
    expect(await screen.findByRole('button', { name: 'Add photo' })).toBeInTheDocument();
  });
});
