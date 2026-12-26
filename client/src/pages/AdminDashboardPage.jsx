import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Icon } from '../components/ui/index.js';
import { QUEUES } from '../lib/adminQueues.js';
import api from '../lib/api.js';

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

/** One queue: its count, and a link to work through it. */
function QueueCard({ queue, summary }) {
  const count = summary[queue.count];
  const overdue = queue.count === 'pendingVerification' ? summary.overdueVerification : 0;
  return (
    <Link
      to={queue.to}
      className="flex flex-col gap-1 rounded-panel bg-mist px-[22px] py-5 text-midnight no-underline hover:shadow-[inset_0_0_0_1.5px_var(--color-line-strong)]"
    >
      <span className="flex items-center justify-between gap-2 text-sm font-semibold text-slate">
        {queue.title}
        <Icon name="arrow" size={18} />
      </span>
      <b className="font-display text-[34px] leading-tight tracking-[-0.03em]">{count}</b>
      <span
        className={['text-[13px] font-semibold', count ? 'text-warning-text' : 'text-success'].join(
          ' ',
        )}
      >
        {count === 0
          ? 'Nothing to review'
          : overdue
            ? `${overdue} older than 2 days`
            : 'Needs a look'}
      </span>
    </Link>
  );
}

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
        <>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {QUEUES.map((queue) => (
              <QueueCard key={queue.count} queue={queue} summary={summary} />
            ))}
          </div>
          <section
            aria-labelledby="people-h"
            className="flex flex-col gap-2 rounded-panel p-6 shadow-[inset_0_0_0_1.5px_var(--color-line)] xl:max-w-[420px]"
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
            <Link to="/admin/users" className="link self-start">
              Find someone
            </Link>
          </section>
        </>
      )}
    </div>
  );
}
