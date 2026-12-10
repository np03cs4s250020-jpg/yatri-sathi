import { useState } from 'react';
import { useAuth } from '../auth/useAuth.js';
import { ROLE_LABELS } from '../auth/roles.js';
import { Alert, Button, Input } from '../components/ui/index.js';
import api from '../lib/api.js';
import { formError } from '../lib/errors.js';
import { BIO_MAX } from '../lib/profile.js';

function formFrom(user) {
  return {
    name: user?.name ?? '',
    country: user?.country ?? '',
    languages: (user?.languages ?? []).join(', '),
    bio: user?.bio ?? '',
  };
}

/** "English, some French" → ["English", "some French"] */
function splitLanguages(text) {
  return text
    .split(',')
    .map((l) => l.trim())
    .filter(Boolean);
}

function check(form) {
  const fields = {};
  if (!form.name.trim()) fields.name = 'Please enter your name';
  if (!form.country.trim()) fields.country = 'Please enter your country';
  if (form.bio.trim().length > BIO_MAX)
    fields.bio = `Keep your bio to ${BIO_MAX} characters or fewer`;
  if (splitLanguages(form.languages).length > 10) fields.languages = 'Add up to 10 languages';
  return fields;
}

/** Server field names like "languages[0]" belong to the languages input. */
function fieldErrors(fields) {
  const out = {};
  for (const [key, msg] of Object.entries(fields)) {
    const base = key.replace(/\[\d+\]$/, '');
    if (!out[base]) out[base] = msg;
  }
  return out;
}

function joined(createdAt) {
  if (!createdAt) return null;
  return `joined ${new Date(createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`;
}

/**
 * Settings › Profile. Travellers edit name, country, languages and a line for hosts (US-014).
 */
export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState(() => formFrom(user));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  const bioLength = form.bio.trim().length;

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
    setMessage(null);
  };

  function cancel() {
    setForm(formFrom(user));
    setErrors({});
    setMessage(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const fields = check(form);
    setErrors(fields);
    if (Object.keys(fields).length) {
      setMessage({ tone: 'error', text: 'Please fix the highlighted fields.' });
      return;
    }

    const body = {
      name: form.name.trim(),
      country: form.country.trim(),
      languages: splitLanguages(form.languages),
      bio: form.bio.trim(),
    };
    setSaving(true);
    try {
      const { data } = await api.patch('/users/me', body);
      setUser(data.user);
      setForm(formFrom(data.user));
      setMessage({ tone: 'success', text: 'Your profile is saved.' });
    } catch (err) {
      const { message: text, fields: serverFields } = formError(err);
      setErrors(fieldErrors(serverFields));
      setMessage({ tone: 'error', text });
    } finally {
      setSaving(false);
    }
  }

  const subtitle = [ROLE_LABELS[user.role], joined(user.createdAt), user.country]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-6 pb-7">
        <span
          aria-hidden="true"
          className="flex h-24 w-24 flex-none items-center justify-center rounded-full bg-glacier font-display text-[38px] font-semibold text-white"
        >
          {user.name?.[0]?.toUpperCase()}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="m-0 font-display text-[26px] leading-tight font-semibold">{user.name}</h2>
          <span className="text-sm text-slate">{subtitle}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col">
        <section
          aria-labelledby="about-h"
          className="flex flex-col gap-4 border-t border-line py-7"
        >
          <h2 id="about-h" className="m-0 font-display text-xl leading-tight font-semibold">
            About you
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full name"
              name="name"
              autoComplete="name"
              required
              maxLength={80}
              value={form.name}
              onChange={update('name')}
              error={errors.name}
            />
            <Input
              label="Email"
              type="email"
              value={user.email}
              readOnly
              hint="You sign in with this. It can’t be changed here."
            />
            <Input
              label="Country"
              name="country"
              autoComplete="country-name"
              required
              maxLength={60}
              value={form.country}
              onChange={update('country')}
              error={errors.country}
            />
            <Input
              label="Languages you speak"
              name="languages"
              value={form.languages}
              onChange={update('languages')}
              hint="Separate them with commas."
              error={errors.languages}
            />
          </div>
          <Input
            as="textarea"
            rows={3}
            label="A line for hosts"
            name="bio"
            value={form.bio}
            onChange={update('bio')}
            labelExtra={
              <span
                className={[
                  'text-[13px]',
                  bioLength > BIO_MAX ? 'font-semibold text-error' : 'text-slate',
                ].join(' ')}
              >
                {bioLength} / {BIO_MAX}
              </span>
            }
            hint="Hosts see this when you send a request."
            error={errors.bio}
          />
        </section>

        {message && (
          <Alert tone={message.tone} className="mb-4">
            {message.text}
          </Alert>
        )}
        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="submit" variant="dark" size="lg" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
          <Button variant="ghost" size="lg" onClick={cancel} disabled={saving}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
