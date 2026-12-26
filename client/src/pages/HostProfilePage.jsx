import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ROLE_LABELS } from '../auth/roles.js';
import ListingCard from '../components/listing/ListingCard.jsx';
import VerifiedBadge from '../components/trust/VerifiedBadge.jsx';
import { Alert, Icon, VerifiedMark } from '../components/ui/index.js';
import api from '../lib/api.js';
import { formError } from '../lib/errors.js';
import { monthYear } from '../lib/verification.js';
import NotFoundPage from './NotFoundPage.jsx';

const dot = 'inline-block rounded-full';

function Breadcrumb({ name }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center text-sm font-semibold">
      <Link to="/" className="flex min-h-11 items-center gap-2 text-midnight no-underline">
        <span aria-hidden="true" className={`${dot} size-[9px] bg-midnight`} />
        Home
      </Link>
      <span aria-hidden="true" className="mx-2.5 w-9 border-t-3 border-dotted border-marigold" />
      <span aria-current="page" className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={`${dot} size-3.5 bg-marigold shadow-[0_0_0_4px_var(--color-marigold-tint)]`}
        />
        {name}
      </span>
    </nav>
  );
}

/** Only what our team has really checked for this person. */
function TrustCard({ host, firstName }) {
  if (!host.badge) return null;
  const facts = ['Government ID checked by our team'];
  if (host.badge.kind === 'guide') {
    facts.push(`Trekking licence checked, valid to ${monthYear(host.badge.validUntil)}`);
  }
  return (
    <section
      aria-labelledby="trust-h"
      className="flex flex-col gap-4 rounded-[24px] bg-white p-6 shadow-[0_18px_40px_rgb(11_22_32/0.10)]"
    >
      <h2 id="trust-h" className="m-0 text-xl leading-tight font-semibold">
        Why you can trust {firstName}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-3 p-0 text-sm">
        {facts.map((fact) => (
          <li key={fact} className="flex items-center gap-3">
            <span className="text-glacier">
              <VerifiedMark size={20} />
            </span>
            {fact}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Fact({ icon, children }) {
  return (
    <span className="flex items-center gap-2">
      <Icon name={icon} size={20} className="text-slate" />
      {children}
    </span>
  );
}

/** /hosts/:id: the public profile of a host or guide (US-025). */
export default function HostProfilePage() {
  const { id } = useParams();
  const [result, setResult] = useState({});

  useEffect(() => {
    let live = true;
    api
      .get(`/hosts/${encodeURIComponent(id)}`)
      .then(({ data }) => live && setResult({ id, host: data.host }))
      .catch(
        (err) =>
          live &&
          setResult({ id, missing: err?.response?.status === 404, error: formError(err).message }),
      );
    return () => {
      live = false;
    };
  }, [id]);

  const { host, missing, error } = result.id === id ? result : {};
  if (missing) {
    return (
      <NotFoundPage
        title="We can’t find this host"
        text="The link may be old, or this person may no longer host with us."
      />
    );
  }
  if (!host) {
    return (
      <main className="mx-auto max-w-[1360px] px-5 py-12 sm:px-10">
        {error ? (
          <Alert>{error}</Alert>
        ) : (
          <p role="status" className="m-0 text-slate">
            Loading…
          </p>
        )}
      </main>
    );
  }

  const guide = host.role === 'guide';
  const firstName = host.name.split(' ')[0];
  const { count, average } = host.reviews;

  return (
    <main className="mx-auto max-w-[1360px] px-5 pt-6 pb-24 sm:px-10">
      <Breadcrumb name={host.name} />
      <div className="mt-8 grid items-start gap-12 lg:grid-cols-[380px_minmax(0,1fr)] lg:gap-16">
        <div className="flex flex-col gap-8">
          <div className="stamp w-full max-w-[340px] -rotate-[1.5deg] self-center">
            {host.avatarUrl ? (
              <img
                src={host.avatarUrl}
                alt={host.name}
                className="block aspect-square w-full object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex aspect-square items-center justify-center bg-glacier-tint font-display text-[120px] font-bold text-glacier-text"
              >
                {host.name[0].toUpperCase()}
              </span>
            )}
          </div>
          <TrustCard host={host} firstName={firstName} />
        </div>

        <div className="flex min-w-0 flex-col gap-12">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <VerifiedBadge badge={host.badge} />
              <span className="text-sm font-semibold text-slate">{ROLE_LABELS[host.role]}</span>
            </div>
            <h1 className="m-0 text-[clamp(40px,5.4vw,76px)] leading-[0.95] font-bold tracking-[-0.045em] break-words">
              {host.name}
            </h1>
            <div className="flex flex-wrap gap-x-6 gap-y-2 font-semibold text-ink-2">
              {host.area && <Fact icon="pin">{host.area}</Fact>}
              {host.languages.length > 0 && <Fact icon="chat">{host.languages.join(', ')}</Fact>}
              {host.experienceYears > 0 && (
                <Fact icon="cal">
                  {host.experienceYears} {host.experienceYears === 1 ? 'year' : 'years'}{' '}
                  {guide ? 'guiding' : 'hosting'}
                </Fact>
              )}
              {host.regions.length > 0 && <Fact icon="flag">{host.regions.join(', ')}</Fact>}
            </div>
            {host.bio && (
              <p className="m-0 max-w-[34em] text-[clamp(18px,1.5vw,21px)] leading-normal whitespace-pre-line">
                {host.bio}
              </p>
            )}
          </div>

          <section aria-labelledby="reviews-h" className="border-y border-line py-7">
            <h2 id="reviews-h" className="sr-only">
              Reviews
            </h2>
            {count > 0 ? (
              <dl className="m-0 flex flex-wrap gap-12">
                {[
                  [average.toFixed(1), 'average rating'],
                  [count, count === 1 ? 'review' : 'reviews'],
                ].map(([value, term]) => (
                  <div key={term} className="flex flex-col-reverse">
                    <dt className="text-sm font-semibold text-slate">{term}</dt>
                    <dd className="m-0 font-display text-[40px] leading-tight font-bold tracking-[-0.03em]">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="m-0 text-slate">No reviews yet.</p>
            )}
          </section>

          <section aria-labelledby="listings-h" className="flex flex-col gap-5">
            <h2 id="listings-h" className="m-0 text-[clamp(26px,2.4vw,34px)] font-semibold">
              {guide ? 'Treks' : 'Experiences'} with {firstName}
            </h2>
            {host.listings.length ? (
              <div className="grid gap-6 sm:grid-cols-2">
                {host.listings.map((l) => (
                  <ListingCard key={l.id} listing={l} host={host} />
                ))}
              </div>
            ) : (
              <p className="m-0 text-slate">{firstName} has nothing open for booking yet.</p>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
