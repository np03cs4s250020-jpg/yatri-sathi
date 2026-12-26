import { useEffect, useState } from 'react';
import { Alert } from '../components/ui/index.js';
import { QUEUES } from '../lib/adminQueues.js';
import api from '../lib/api.js';
import { formError } from '../lib/errors.js';

/**
 * /admin/listings, /admin/disputes and /admin/reports: how much is waiting. The tools to work
 * through each queue arrive with listings, disputes and reports themselves.
 */
export default function AdminQueuePage({ queue }) {
  const { title, waiting } = QUEUES.find((q) => q.count === queue);
  const [count, setCount] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let live = true;
    api
      .get('/admin/summary')
      .then(({ data }) => live && setCount(data[queue]))
      .catch((err) => live && setError(formError(err).message));
    return () => {
      live = false;
    };
  }, [queue]);

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] font-semibold tracking-[0.1em] text-slate uppercase">
          Admin
        </span>
        <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">{title}</h1>
      </div>
      {error && <Alert>{error}</Alert>}
      {count === null && !error && (
        <p role="status" className="m-0 text-slate">
          Loading…
        </p>
      )}
      {count !== null && (
        <p className="m-0 rounded-panel bg-mist p-6 text-ink-2">
          {count === 0 ? 'Nothing to review.' : `${count} ${waiting[count === 1 ? 0 : 1]}`}
        </p>
      )}
    </div>
  );
}
