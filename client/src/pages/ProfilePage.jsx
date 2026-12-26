import { useState } from 'react';
import { useAuth } from '../auth/useAuth.js';
import { ROLE_LABELS } from '../auth/roles.js';
import PhotoControls from '../components/profile/PhotoControls.jsx';
import { Alert, Avatar, Button, ButtonLink, Icon, Input } from '../components/ui/index.js';
import api from '../lib/api.js';
import { formError } from '../lib/errors.js';
import { BIO_MAX, TREK_REGIONS } from '../lib/profile.js';

const isHostRole = (role) => role === 'host' || role === 'guide';

function formFrom(user) {
  return {
    name: user?.name ?? '',
    country: user?.country ?? '',
    languages: (user?.languages ?? []).join(', '),
    bio: user?.bio ?? '',
    area: user?.area ?? '',
    experienceYears: user?.experienceYears ?? '',
    regions: user?.regions ?? [],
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
  const years = String(form.experienceYears).trim();
  if (years && !(/^\d+$/.test(years) && Number(years) <= 60))
    fields.experienceYears = 'Years of experience must be a whole number from 0 to 60';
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
 * Hosts and guides also set their area and years of experience; guides pick trekking regions (US-015).
 */
export default function ProfilePage({ inShell = false }) {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState(() => formFrom(user));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  const host = isHostRole(user.role);
  const guide = user.role === 'guide';
  const bioLength = form.bio.trim().length;

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
    setMessage(null);
  };

  function toggleRegion(region) {
    setForm((f) => ({
      ...f,
      regions: f.regions.includes(region)
        ? f.regions.filter((r) => r !== region)
        : [...f.regions, region],
    }));
    setMessage(null);
  }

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
    if (host) {
      body.area = form.area.trim();
      const years = String(form.experienceYears).trim();
      body.experienceYears = years === '' ? null : Number(years);
      if (guide) body.regions = form.regions;
    }

    setSaving(true);
    try {
      const url = host ? '/users/me/host-profile' : '/users/me';
      const { data } = await api.patch(url, body);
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
    <div className={inShell ? 'flex max-w-[720px] flex-col' : 'flex flex-col'}>
      {inShell && (
        <div className="flex flex-col gap-2 pb-8">
          <span className="text-[13px] font-semibold tracking-[0.1em] text-slate uppercase">
            Settings
          </span>
          <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">
            Your profile
          </h1>
          <ButtonLink
            to={`/hosts/${user.id}`}
            variant="outline"
            size="sm"
            className="mt-2 self-start"
          >
            See what travellers see
            <Icon name="arrow" size={18} />
          </ButtonLink>
        </div>
      )}

      <div className="flex items-center gap-6 pb-7">
        <Avatar user={user} size={96} className="self-start font-display" />
        <div className="flex min-w-0 flex-col gap-1">
          {inShell ? (
            <b className="font-display text-[26px] leading-tight font-semibold">{user.name}</b>
          ) : (
            <h2 className="m-0 font-display text-[26px] leading-tight font-semibold">
              {user.name}
            </h2>
          )}
          <span className="text-sm text-slate">{subtitle}</span>
          <div className="pt-2">
            <PhotoControls />
          </div>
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
            rows={host ? 5 : 3}
            label={
              guide ? 'About you as a guide' : host ? 'About you and your home' : 'A line for hosts'
            }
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
            hint={
              guide
                ? 'Travellers see this on your profile. How you started guiding, and what you love about the trails.'
                : host
                  ? 'Travellers see this on your profile. Who lives with you, and what you love sharing.'
                  : 'Hosts see this when you send a request.'
            }
            error={errors.bio}
          />
        </section>

        {host && (
          <section
            aria-labelledby="work-h"
            className="flex flex-col gap-4 border-t border-line py-7"
          >
            <h2 id="work-h" className="m-0 font-display text-xl leading-tight font-semibold">
              {guide ? 'Your guiding' : 'Your hosting'}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Area"
                name="area"
                maxLength={80}
                value={form.area}
                onChange={update('area')}
                hint="Like “Pokhara, Lakeside”. Never your address."
                error={errors.area}
              />
              <Input
                label={guide ? 'Years guiding' : 'Years hosting'}
                name="experienceYears"
                type="number"
                inputMode="numeric"
                min={0}
                max={60}
                value={form.experienceYears}
                onChange={update('experienceYears')}
                error={errors.experienceYears}
              />
            </div>
            {guide && (
              <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
                <legend className="mb-3 p-0 font-semibold text-midnight">Trekking regions</legend>
                <div className="flex flex-wrap gap-2">
                  {TREK_REGIONS.map((region) => {
                    const on = form.regions.includes(region);
                    return (
                      <button
                        key={region}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleRegion(region)}
                        className={[
                          'inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] px-4 text-[15px] font-semibold',
                          on
                            ? 'border-midnight bg-midnight text-white'
                            : 'border-line-strong bg-white text-midnight hover:bg-mist',
                        ].join(' ')}
                      >
                        {on && <Icon name="check" size={16} strokeWidth={2.6} />}
                        {region}
                      </button>
                    );
                  })}
                </div>
                {errors.regions && (
                  <p role="alert" className="m-0 text-sm font-semibold text-error">
                    {errors.regions}
                  </p>
                )}
              </fieldset>
            )}
          </section>
        )}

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
