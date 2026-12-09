import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Button, Card, Input, Modal, OtpInput, Tag } from './index.js';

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

  it.each(['sm', 'md', 'lg'])('has at least a 44px touch target at size %s', (size) => {
    render(<Button size={size}>Pay</Button>);
    const cls = screen.getByRole('button').className;
    expect(cls).toMatch(/min-h-(11|12|14)\b/);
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

describe('Tag and Card', () => {
  it('renders a verified tag with its text', () => {
    render(<Tag tone="verified">Verified guide</Tag>);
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

describe('OtpInput', () => {
  function Demo({ onValue }) {
    const [value, setValue] = useState('');
    return (
      <OtpInput
        value={value}
        onChange={(v) => {
          setValue(v);
          onValue?.(v);
        }}
      />
    );
  }

  it('has six labelled boxes in a named group', () => {
    render(<Demo />);
    expect(screen.getByRole('group', { name: '6-digit code' })).toBeInTheDocument();
    expect(screen.getAllByRole('textbox')).toHaveLength(6);
    expect(screen.getByLabelText('Digit 1 of 6')).toHaveAttribute('autocomplete', 'one-time-code');
  });

  it('moves forward while typing and fills every box on paste', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Demo onValue={onValue} />);
    await user.click(screen.getByLabelText('Digit 1 of 6'));
    await user.keyboard('48');
    expect(screen.getByLabelText('Digit 3 of 6')).toHaveFocus();

    await user.click(screen.getByLabelText('Digit 1 of 6'));
    await user.paste('9 1 2-3 4 5');
    expect(onValue).toHaveBeenLastCalledWith('912345');
    expect(screen.getByLabelText('Digit 6 of 6')).toHaveValue('5');
  });

  it('goes back a box with Backspace and ignores letters', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Demo onValue={onValue} />);
    await user.click(screen.getByLabelText('Digit 1 of 6'));
    await user.keyboard('12a');
    expect(onValue).toHaveBeenLastCalledWith('12');
    await user.keyboard('{Backspace}');
    expect(onValue).toHaveBeenLastCalledWith('1');
    expect(screen.getByLabelText('Digit 2 of 6')).toHaveFocus();
  });
});
