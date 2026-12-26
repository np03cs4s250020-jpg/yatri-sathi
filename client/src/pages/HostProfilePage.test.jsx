import { screen, within } from '@testing-library/react';
import api from '../lib/api.js';
import { duration, npr } from '../lib/listing.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import HostProfilePage from './HostProfilePage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const routes = [{ path: '/hosts/:id', element: <HostProfilePage /> }];
const sita = {
  id: 'h1',
  name: 'Sita Gurung',
  role: 'host',
  avatarUrl: 'https://img.example.com/sita.webp',
  bio: 'Come and cook with us.',
  languages: ['Gurung', 'English'],
  area: 'Pokhara, Lakeside',
  experienceYears: 3,
  regions: [],
  badge: { kind: 'host' },
  listings: [],
  reviews: { count: 0, average: null },
};
const cooking = {
  id: 'l1',
  type: 'experience',
  title: 'Gurung home cooking',
  area: 'Lakeside',
  city: 'Pokhara',
  photo: null,
  price: 2800,
  durationMins: 180,
  durationDays: null,
  capacity: 4,
  rating: { average: 4.9, count: 17 },
};

/** Nobody is signed in; GET /hosts/:id answers with `host` or fails with `status`. */
function serverHas(host, status = 200) {
  api.get.mockImplementation((url) => {
    if (url === '/auth/me') return Promise.reject({ response: { status: 401 } });
    return host
      ? Promise.resolve({ data: { host } })
      : Promise.reject({ response: { status, data: { error: 'Server message' } } });
  });
}

describe('public host profile (US-025)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('shows a visitor the name, photo, bio, languages and badge', async () => {
    serverHas(sita);
    renderWithAuth(routes, { at: '/hosts/h1' });
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Sita Gurung');
    expect(api.get).toHaveBeenCalledWith('/hosts/h1');
    expect(screen.getByRole('img', { name: 'Sita Gurung' })).toHaveAttribute('src', sita.avatarUrl);
    expect(screen.getByText('Come and cook with us.')).toBeInTheDocument();
    expect(screen.getByText('Gurung, English')).toBeInTheDocument();
    expect(screen.getByText('3 years hosting')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Verified host' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Why you can trust Sita' })).toBeInTheDocument();
    expect(screen.getByText('No reviews yet.')).toBeInTheDocument();
    expect(screen.getByText(/nothing open for booking yet/)).toBeInTheDocument();
  });

  it('shows live listings with the badge, and the review summary', async () => {
    serverHas({ ...sita, listings: [cooking], reviews: { count: 38, average: 4.9 } });
    renderWithAuth(routes, { at: '/hosts/h1' });
    const card = within(await screen.findByRole('article'));
    expect(card.getByRole('heading', { name: 'Gurung home cooking' })).toBeInTheDocument();
    expect(card.getByText('NPR 2,800')).toBeInTheDocument();
    expect(card.getByText('3 hours · up to 4 · Lakeside, Pokhara')).toBeInTheDocument();
    expect(card.getByRole('button', { name: 'Verified host' })).toBeInTheDocument();
    expect(screen.getByText('38')).toBeInTheDocument();
    expect(screen.getByText('4.9')).toBeInTheDocument();
  });

  it('shows no badge and no trust claims for someone who is not verified', async () => {
    serverHas({ ...sita, badge: null, listings: [cooking] });
    renderWithAuth(routes, { at: '/hosts/h1' });
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText(/verified/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Why you can trust/)).not.toBeInTheDocument();
  });

  it('shows a guide’s licence month, regions and treks', async () => {
    serverHas({
      ...sita,
      name: 'Dawa Sherpa',
      role: 'guide',
      regions: ['Langtang'],
      badge: { kind: 'guide', validUntil: '2032-03' },
    });
    renderWithAuth(routes, { at: '/hosts/h1' });
    expect(
      await screen.findByRole('button', { name: 'Licence verified · valid to Mar 2032' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Langtang')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Treks with Dawa' })).toBeInTheDocument();
  });

  it('shows the 404 page for an id that does not exist', async () => {
    serverHas(null, 404);
    renderWithAuth(routes, { at: '/hosts/nope' });
    expect(
      await screen.findByRole('heading', { name: 'We can’t find this host' }),
    ).toBeInTheDocument();
    expect(screen.getByText('404')).toBeInTheDocument();
  });

  it('shows an error, not a 404, when the server fails', async () => {
    serverHas(null, 500);
    renderWithAuth(routes, { at: '/hosts/h1' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Server message');
    expect(screen.queryByText('404')).not.toBeInTheDocument();
  });
});

describe('listing wording', () => {
  it('writes durations and prices the way the cards show them', () => {
    expect(duration({ durationDays: 1 })).toBe('1 day');
    expect(duration({ durationMins: 90 })).toBe('1 hour 30 min');
    expect(duration({ durationMins: 45 })).toBe('45 min');
    expect(duration({})).toBe('');
    expect(npr(112800)).toBe('NPR 1,12,800');
  });
});
