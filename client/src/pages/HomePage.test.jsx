import { render, screen } from '@testing-library/react';
import api from '../lib/api.js';
import HomePage from './HomePage.jsx';

vi.mock('../lib/api.js', () => ({ default: { get: vi.fn() } }));

describe('HomePage', () => {
  it('shows that the API is connected when /api/health answers', async () => {
    api.get.mockResolvedValueOnce({ data: { status: 'ok', database: 'connected' } });
    render(<HomePage />);
    expect(await screen.findByText(/connected \(database connected\)/)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/health');
  });

  it('shows a clear message when the API is down', async () => {
    api.get.mockRejectedValueOnce(new Error('Network Error'));
    render(<HomePage />);
    expect(await screen.findByText('not reachable')).toBeInTheDocument();
  });
});
