import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../lib/api.js';
import { renderWithAuth } from '../test/renderWithAuth.jsx';
import HomePage from './HomePage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

function renderHome() {
  api.get.mockRejectedValue({ response: { status: 401 } }); // signed out
  return renderWithAuth([{ path: '/', element: <HomePage /> }], { at: '/' });
}

describe('HomePage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('introduces Sathi and the three ways to travel', async () => {
    renderHome();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Nepal, with a friend.' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Namaste, I’m Sathi/)).toBeInTheDocument();
    for (const name of [
      'Celebrate with a family',
      'Learn from a cultural host',
      'Walk with a licensed guide',
    ]) {
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    }
    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
  });

  it('shows what Nepal is celebrating in the month you pick', async () => {
    const user = userEvent.setup();
    renderHome();
    const months = screen.getByRole('group', { name: 'Pick a month' });
    expect(within(months).getByRole('button', { name: /Dec/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('Yomari Punhi', { selector: 'b' })).toBeInTheDocument();

    await user.click(within(months).getByRole('button', { name: /Apr/ }));
    expect(within(months).getByRole('button', { name: /Apr/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('Bisket Jatra')).toBeInTheDocument();
    expect(screen.getByText('Sathi’s tip for April')).toBeInTheDocument();
  });

  it('picks the month from the arrival date', async () => {
    const user = userEvent.setup();
    renderHome();
    // Date pickers are browser widgets, so set the value directly.
    fireEvent.change(screen.getByLabelText('Arriving'), { target: { value: '2027-01-10' } });
    await user.click(screen.getByRole('button', { name: 'See what’s on' }));
    expect(screen.getByText('Maghi')).toBeInTheDocument();
  });

  it('tells each festival booking as a story with its own days', async () => {
    const user = userEvent.setup();
    renderHome();
    const story = screen.getByRole('list', { name: 'Dashain booking story' });
    expect(within(story).getAllByRole('listitem')).toHaveLength(4);

    await user.click(screen.getByRole('button', { name: 'Tihar' }));
    const tihar = screen.getByRole('list', { name: 'Tihar booking story' });
    expect(within(tihar).getAllByRole('listitem')).toHaveLength(5);

    await user.click(within(tihar).getByRole('button', { name: /Bhai Tika/ }));
    expect(within(tihar).getByRole('button', { name: /Bhai Tika/ })).toHaveAttribute(
      'aria-current',
      'step',
    );
  });
});
