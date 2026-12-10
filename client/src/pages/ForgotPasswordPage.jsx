import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import { Alert, Button, Icon, Input } from '../components/ui/index.js';
import api from '../lib/api.js';
import { formError } from '../lib/errors.js';

const RESEND_SECONDS = 30;

/** Forgot password: ask for the email, then "Check your inbox" (US-018). */
export default function ForgotPasswordPage() {
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email ?? '');
  const [sentTo, setSentTo] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send(address) {
    setSending(true);
    setMessage('');
    try {
      await api.post('/auth/forgot-password', { email: address });
      setSentTo(address);
      setWait(RESEND_SECONDS);
      return true;
    } catch (err) {
      const { message: msg, fields } = formError(err);
      if (fields.email) setError(fields.email);
      else setMessage(msg);
      return false;
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) {
      setError('Please enter a valid email address');
      return;
    }
    setError('');
    send(address);
  }

  if (sentTo) {
    return (
      <AuthLayout>
        <span
          aria-hidden="true"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-marigold-tint text-midnight"
        >
          <Icon name="mail" />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">
            Check your inbox
          </h1>
          <p className="m-0 text-ink-2">
            If there’s an account for <b>{sentTo}</b>, a reset link is on its way. It works for 30
            minutes.
          </p>
        </div>
        <div className="flex flex-col gap-1 rounded-[18px] bg-mist p-4 text-[15px]">
          <b>Nothing arrived?</b>
          <span className="text-slate">Check spam, or wait a minute and send it again.</span>
        </div>
        {message && <Alert>{message}</Alert>}
        <Button
          variant="outline"
          size="lg"
          block
          disabled={sending || wait > 0}
          onClick={() => send(sentTo)}
        >
          {sending ? 'Sending…' : wait > 0 ? `Send again in ${wait}s` : 'Send again'}
        </Button>
        <button
          type="button"
          onClick={() => {
            setSentTo(null);
            setMessage('');
          }}
          className="link flex min-h-11 cursor-pointer items-center self-start border-0 bg-transparent p-0 text-[15px]"
        >
          Use a different email
        </button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">
          Reset your password
        </h1>
        <p className="m-0 text-ink-2">
          Enter the email you signed up with and we’ll send you a link.
        </p>
      </div>
      {message && <Alert>{message}</Alert>}
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError('');
          }}
          error={error}
        />
        <Button type="submit" size="lg" block disabled={sending}>
          {sending ? 'Sending…' : 'Send reset link'}
        </Button>
      </form>
      <Link
        to="/login"
        className="flex min-h-11 items-center gap-2 self-start text-[15px] font-semibold text-midnight no-underline"
      >
        <Icon name="back" size={18} />
        Back to sign in
      </Link>
    </AuthLayout>
  );
}
