import { useEffect, useState } from 'react';
import api from '../lib/api.js';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';

export default function HomePage() {
  const [health, setHealth] = useState({ state: 'loading' });

  useEffect(() => {
    let active = true;
    api
      .get('/health')
      .then((res) => active && setHealth({ state: 'ok', database: res.data.database }))
      .catch(() => active && setHealth({ state: 'down' }));
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <p lang="ne" className="text-lg text-muted">
        यात्री साथी
      </p>
      <h1 className="mt-1 text-4xl font-semibold text-ink">Yatri Sathi</h1>
      <p className="mt-3 text-muted">
        Meet verified local hosts and licensed trekking guides across Nepal, around the festivals
        that matter.
      </p>

      <Card className="mt-8">
        <h2 className="text-xl font-semibold">Development status</h2>
        <p className="mt-2" role="status">
          API: {health.state === 'loading' && <span className="text-muted">checking…</span>}
          {health.state === 'ok' && (
            <Badge variant="success">connected (database {health.database})</Badge>
          )}
          {health.state === 'down' && <Badge variant="error">not reachable</Badge>}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button>Explore experiences</Button>
          <Button variant="festival">Festival calendar</Button>
          <Button variant="secondary">Become a host</Button>
        </div>
      </Card>
    </main>
  );
}
