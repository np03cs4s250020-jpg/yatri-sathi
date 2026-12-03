import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { roleHome } from '../auth/roles.js';
import { formError } from '../lib/errors.js';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import Input from '../components/ui/Input.jsx';

const EMPTY = { name: '', email: '', password: '', country: '' };

function checkForm(form) {
  const fields = {};
  if (!form.name.trim()) fields.name = 'Please enter your name';
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim()))
    fields.email = 'Please enter a valid email address';
  if (form.password.length < 8) fields.password = 'Password must be at least 8 characters';
  if (!form.country.trim()) fields.country = 'Please enter your country';
  return fields;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage('');
    const fields = checkForm(form);
    setErrors(fields);
    if (Object.keys(fields).length) return;

    setSubmitting(true);
    try {
      const user = await register({ ...form, role: 'traveller' });
      navigate(roleHome(user.role), { replace: true });
    } catch (err) {
      const { message: msg, fields: serverFields } = formError(err);
      setErrors(serverFields);
      if (!Object.keys(serverFields).length) setMessage(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <Card>
        <h1 className="text-3xl font-semibold">Create your account</h1>
        <p className="mt-2 text-muted">Book local experiences and keep your travel history.</p>

        {message && (
          <p role="alert" className="mt-4 rounded-lg bg-error/10 px-3 py-2 text-error">
            {message}
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <Input
            label="Full name"
            name="name"
            autoComplete="name"
            required
            value={form.name}
            onChange={update('name')}
            error={errors.name}
          />
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={update('email')}
            error={errors.email}
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters."
            required
            value={form.password}
            onChange={update('password')}
            error={errors.password}
          />
          <Input
            label="Country"
            name="country"
            autoComplete="country-name"
            required
            value={form.country}
            onChange={update('country')}
            error={errors.country}
          />
          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
          </Button>
        </form>

        <p className="mt-6 text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-blue underline">
            Log in
          </Link>
        </p>
      </Card>
    </main>
  );
}
