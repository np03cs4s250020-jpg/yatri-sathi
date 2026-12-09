import { useEffect, useState } from 'react';
import api from '../lib/api.js';
import { Alert } from '../components/ui/index.js';

const PEOPLE = [
  ['traveller', 'Travellers'],
  ['host', 'Cultural hosts'],
  ['guide', 'Trekking guides'],
  ['admin', 'Admins'],
];

const now = () =>
  new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/admin/summary')
      .then((res) => active && setSummary(res.data))
      .catch(
        (err) => active && setError(err?.response?.data?.error || 'Could not load the summary.'),
      );
    return () => {
      active = false;
    };
  }, []);

  const total = summary ? Object.values(summary.users).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold tracking-[0.1em] text-slate uppercase">
            Admin
          </span>
          <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">Overview</h1>
        </div>
        <span className="text-[15px] text-slate">{now()}</span>
      </div>

      {error && <Alert>{error}</Alert>}
      {!summary && !error && (
        <p role="status" className="text-slate">
          Loading…
        </p>
      )}

      {summary && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <section
            aria-labelledby="queue-h"
            className="flex flex-col gap-1 rounded-panel bg-mist px-[22px] py-5"
          >
            <h2
              id="queue-h"
              className="m-0 font-sans text-sm font-semibold tracking-normal text-slate"
            >
              Waiting for verification
            </h2>
            <b className="font-display text-[34px] tracking-[-0.03em]">
              {summary.pendingVerification}
            </b>
            <span
              className={[
                'text-[13px] font-semibold',
                summary.pendingVerification ? 'text-warning' : 'text-success',
              ].join(' ')}
            >
              {summary.pendingVerification === 0
                ? 'No hosts or guides are waiting for verification.'
                : `${summary.pendingVerification} waiting for review.`}
            </span>
          </section>

          <section
            aria-labelledby="people-h"
            className="flex flex-col gap-2 rounded-panel p-6 shadow-[inset_0_0_0_1.5px_var(--color-line)] xl:row-span-2"
          >
            <h2 id="people-h" className="m-0 text-xl font-semibold tracking-[-0.02em]">
              People
            </h2>
            <dl className="m-0 flex flex-col">
              {PEOPLE.map(([key, label]) => (
                <div key={key} className="flex min-h-11 items-center justify-between text-[15px]">
                  <dt>{label}</dt>
                  <dd className="m-0 font-semibold">{summary.users[key]}</dd>
                </div>
              ))}
              <div className="flex min-h-11 items-center justify-between border-t border-line text-[15px]">
                <dt className="text-slate">Everyone</dt>
                <dd className="m-0 font-semibold">{total}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </div>
  );
}
