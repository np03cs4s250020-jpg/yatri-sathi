import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { roleHome } from '../auth/roles.js';
import { formError } from '../lib/errors.js';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import AuthTabs from '../components/auth/AuthTabs.jsx';
import { Alert, Button, Input } from '../components/ui/index.js';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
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
      const result = await login(email, password);
      if (result.twoStep) {
        // Password is right; the code comes next.
        navigate('/verify', { state: { twoStep: result.twoStep, from } });
        return;
      }
      // Go back to the page that asked for sign-in, otherwise to the role's home page.
      navigate(from && from !== '/login' ? from : roleHome(result.user.role), { replace: true });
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
    <AuthLayout>
      <AuthTabs current="in" state={location.state} />
      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">
          Welcome back
        </h1>
        {from && <p className="m-0 text-slate">Please sign in to continue.</p>}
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
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          labelExtra={
            <Link
              to="/forgot-password"
              state={{ email: email.trim() }}
              className="link -my-3 inline-flex min-h-11 items-center text-[13px]"
            >
              Forgot it?
            </Link>
          }
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <Button type="submit" size="lg" block disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <p className="m-0 text-[13px] text-slate">
        Hosts, guides and admins are always asked for a code as well as their password.
      </p>
    </AuthLayout>
  );
}
