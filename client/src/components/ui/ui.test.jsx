import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Badge, Button, Card, Input, Modal } from './index.js';

describe('Button', () => {
  it('is a real button that can be reached and pressed with the keyboard', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Book now</Button>);
    const button = screen.getByRole('button', { name: 'Book now' });

    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('shows a visible focus ring and a 44px minimum touch target', () => {
    render(<Button>Pay</Button>);
    const cls = screen.getByRole('button').className;
    expect(cls).toMatch(/focus-visible:ring-2/);
    expect(cls).toMatch(/min-h-11/);
    expect(cls).toMatch(/min-w-11/);
  });

  it('defaults to type="button" so it never submits a form by accident', () => {
    render(<Button>Cancel</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });
});

describe('Input', () => {
  it('is labelled, so screen readers announce it', () => {
    render(<Input label="Email" type="email" />);
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('links its error message and marks itself invalid', () => {
    render(<Input label="Password" type="password" error="Too short" />);
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Too short');
    expect(screen.getByRole('alert')).toHaveTextContent('Too short');
  });
});

describe('Badge and Card', () => {
  it('renders a verified badge with its text', () => {
    render(<Badge variant="verified">Verified guide</Badge>);
    expect(screen.getByText('Verified guide')).toBeInTheDocument();
  });

  it('renders a card as the chosen element', () => {
    render(
      <Card as="article" aria-label="Listing">
        Content
      </Card>,
    );
    expect(screen.getByRole('article', { name: 'Listing' })).toBeInTheDocument();
  });
});

describe('Modal', () => {
  function Demo() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open</Button>
        <Modal open={open} onClose={() => setOpen(false)} title="Cancel booking?">
          <p>Body</p>
        </Modal>
      </>
    );
  }

  it('opens as a labelled dialog and closes with the close button', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = screen.getByRole('dialog', { name: 'Cancel booking?' });
    expect(dialog).toHaveAttribute('open');

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(dialog).not.toHaveAttribute('open');
  });
});
