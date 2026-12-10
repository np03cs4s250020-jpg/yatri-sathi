import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { formError } from '../lib/errors.js';
import { passwordProblem } from '../lib/password.js';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import AuthTabs from '../components/auth/AuthTabs.jsx';
import MethodChoice from '../components/auth/MethodChoice.jsx';
import { Sathi } from '../components/brand/index.js';
import { Alert, Button, Icon, Input } from '../components/ui/index.js';

const ROLE_OPTIONS = [
  {
    value: 'traveller',
    label: 'I’m travelling',
    hint: 'Find festivals, hosts and guides',
    art: 'hello',
  },
  { value: 'host', label: 'I want to host', hint: 'Share your home, food or craft', art: 'happy' },
  {
    value: 'guide',
    label: 'I’m a trekking guide',
    hint: 'You’ll need your government licence',
    art: 'trek',
  },
];

function checkForm(form) {
  const fields = {};
  if (!form.name.trim()) fields.name = 'Please enter your name';
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim()))
    fields.email = 'Please enter a valid email address';
  const problem = passwordProblem(form.password);
  if (problem) fields.password = problem;
  if (!form.confirmPassword) fields.confirmPassword = 'Please type your password again';
  else if (form.confirmPassword !== form.password)
    fields.confirmPassword = 'Passwords do not match';
  if (!form.country.trim()) fields.country = 'Please enter your country';
  return fields;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const startRole = ROLE_OPTIONS.some((r) => r.value === params.get('role'))
    ? params.get('role')
    : 'traveller';
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    country: '',
    role: startRole,
  });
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
      // The confirmation only guards against typos here; the API never needs it.
      const { name, email, password, country, role } = form;
      const { twoStep } = await register({ name, email, password, country, role });
      // Step 2 of 2: confirm the email with the code we just sent.
      navigate('/verify', { state: { twoStep } });
    } catch (err) {
      const { message: msg, fields: serverFields } = formError(err);
      setErrors(serverFields);
      if (!Object.keys(serverFields).length) setMessage(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <AuthTabs current="up" />
      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">
          Join Yatri Sathi
        </h1>
        <p className="m-0 text-[13px] font-semibold text-slate">Step 1 of 2</p>
      </div>

      {message && <Alert>{message}</Alert>}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 p-0 font-semibold">I’m joining as</legend>
          {ROLE_OPTIONS.map((opt) => (
            <MethodChoice
              key={opt.value}
              name="role"
              value={opt.value}
              checked={form.role === opt.value}
              onChange={update('role')}
              title={opt.label}
              hint={opt.hint}
              art={<Sathi size={48} expression={opt.art} />}
            />
          ))}
        </fieldset>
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
          hint="We’ll send a 6-digit code to confirm it."
          value={form.email}
          onChange={update('email')}
          error={errors.email}
        />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, with a number."
          required
          value={form.password}
          onChange={update('password')}
          error={errors.password}
        />
        <Input
          label="Confirm password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          value={form.confirmPassword}
          onChange={update('confirmPassword')}
          error={errors.confirmPassword}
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
        <Button type="submit" size="lg" block disabled={submitting}>
          {submitting
            ? 'Creating account…'
            : form.role === 'traveller'
              ? 'Create account'
              : 'Create account and get verified'}
        </Button>
        {form.role === 'guide' && (
          <p className="m-0 flex items-start gap-2 rounded-panel bg-mist px-4 py-3.5 text-[15px]">
            <span className="mt-0.5 text-glacier">
              <Icon name="doc" size={18} />
            </span>
            <span>
              Next, we’ll ask for your ID and trekking licence. You can look around while we check
              them (usually 2 working days).
            </span>
          </p>
        )}
      </form>
    </AuthLayout>
  );
}
