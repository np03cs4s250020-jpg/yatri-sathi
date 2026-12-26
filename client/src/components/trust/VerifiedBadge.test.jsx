import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import VerifiedBadge from './VerifiedBadge.jsx';

describe('VerifiedBadge (US-024)', () => {
  it('says "Verified host" and explains what was checked', async () => {
    render(<VerifiedBadge badge={{ kind: 'host' }} />);
    const badge = screen.getByRole('button', { name: 'Verified host' });
    expect(badge).toHaveAccessibleDescription('Our team checked this host’s government ID.');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.tab();
    expect(badge).toHaveFocus();
    expect(screen.getByRole('tooltip')).toHaveTextContent(/government ID/);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('opens on hover and on tap', async () => {
    render(<VerifiedBadge badge={{ kind: 'host' }} />);
    const user = userEvent.setup();
    const badge = screen.getByRole('button');
    await user.hover(badge);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    await user.unhover(badge);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    await user.click(badge);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
  });

  it('says "Licence verified" with the expiry month for a guide', () => {
    render(<VerifiedBadge badge={{ kind: 'guide', validUntil: '2032-03' }} />);
    expect(
      screen.getByRole('button', { name: 'Licence verified · valid to Mar 2032' }),
    ).toHaveAccessibleDescription(/government ID and trekking licence/);
  });

  it('shows nothing for someone who is not verified', () => {
    const { container } = render(<VerifiedBadge badge={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
