import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { roleHome } from '../auth/roles.js';
import { formError } from '../lib/errors.js';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import Input from '../components/ui/Input.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage('');
    const fields = {};
    if (!email.trim()) fields.email = 'Please enter your email';
    if (!password) fields.password = 'Please enter your password';
    setErrors(fields);
    if (Object.keys(fields).length) return;

    setSubmitting(true);
    try {
      const user = await login(email, password);
      // Go back to the page that asked for login, otherwise to the role's home page.
      const from = location.state?.from;
      navigate(from && from !== '/login' ? from : roleHome(user.role), { replace: true });
    } catch (err) {
      const { message: msg, fields: serverFields } = formError(err);
      setErrors(serverFields);
      setMessage(Object.keys(serverFields).length ? '' : msg);
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <Card>
        <h1 className="text-3xl font-semibold">Log in</h1>
        {location.state?.from && <p className="mt-2 text-muted">Please log in to continue.</p>}

        {message && (
          <p role="alert" className="mt-4 rounded-lg bg-error/10 px-3 py-2 text-error">
            {message}
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? 'Logging in…' : 'Log in'}
          </Button>
        </form>

        <p className="mt-6 text-muted">
          New to Yatri Sathi?{' '}
          <Link to="/register" className="font-semibold text-blue underline">
            Create an account
          </Link>
        </p>
      </Card>
    </main>
  );
}
