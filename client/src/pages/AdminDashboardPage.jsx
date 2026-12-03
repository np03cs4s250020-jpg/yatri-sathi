import { useEffect, useState } from 'react';
import api from '../lib/api.js';
import Card from '../components/ui/Card.jsx';

const LABELS = [
  ['traveller', 'Travellers'],
  ['host', 'Cultural hosts'],
  ['guide', 'Trekking guides'],
  ['admin', 'Admins'],
];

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

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-semibold">Admin dashboard</h1>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-error/10 px-3 py-2 text-error">
          {error}
        </p>
      )}
      {!summary && !error && (
        <p role="status" className="mt-4 text-muted">
          Loading…
        </p>
      )}

      {summary && (
        <>
          <h2 className="mt-8 text-xl font-semibold">Users</h2>
          <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {LABELS.map(([key, label]) => (
              <Card key={key} className="p-4">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="mt-1 font-display text-3xl font-semibold">{summary.users[key]}</dd>
              </Card>
            ))}
          </dl>
          <Card className="mt-6">
            <h2 className="text-xl font-semibold">Verification queue</h2>
            <p className="mt-2 text-muted">
              {summary.pendingVerification === 0
                ? 'No hosts or guides are waiting for verification.'
                : `${summary.pendingVerification} waiting for review.`}
            </p>
          </Card>
        </>
      )}
    </main>
  );
}
